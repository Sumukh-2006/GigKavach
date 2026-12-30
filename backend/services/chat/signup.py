"""The sign-up conversation: language, platform, shift, ID, UPI, areas, plan, payment."""
import re
import uuid
from datetime import timedelta

import db
from services import areas, policies
from services.chat import state
from services.texts import LANGUAGES, SHIFT_ORDER, render
from utils import clock

UPI = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,30}$")
PLANS = ("basic", "plus", "pro")
HOLD_AFTER = 5
NUMBERS = ("1️⃣", "2️⃣", "3️⃣")


def pick(text: str, options):
    text = text.strip()
    return options[int(text) - 1] if text.isdigit() and 1 <= int(text) <= len(options) else None


def day(utc) -> str:
    return clock.to_ist(utc).strftime("%d %b, %I:%M %p")


def plan_text(quotes: list[dict], language: str) -> str:
    return "\n".join(render("plan_line", language, n=n, name=q["name"], price=f"{q['price']:g}", pct=q["coverage_pct"])[0]
                     for n, q in zip(NUMBERS, quotes))


async def list_prices() -> list[dict]:
    """Prices before we know the worker; there is no trust record yet, so no discount."""
    return [dict(plan=p["code"], name=p["name"], price=p["weekly_price"], coverage_pct=p["coverage_pct"])
            for p in await db.fetch("SELECT * FROM plans ORDER BY weekly_price")]


async def start(phone: str):
    await state.save(phone, {"flow": "signup", "step": "language", "language": "en"})
    return "welcome", "en", {}


async def answer(phone: str, text: str, s: dict, network: str | None, sample: bool):
    """Returns (message kind, language, values, error kind or None, error values)."""
    language, step = s["language"], s["step"]

    async def ask(next_step: str, kind: str, **values):
        s["step"] = next_step
        await state.save(phone, s)
        return kind, s["language"], values, None, {}

    if step == "language":
        if choice := pick(text, LANGUAGES):
            s["language"] = choice
            return await ask("platform", "ask_platform")
        return "welcome", language, {}, "invalid_choice", {}
    if step == "platform":
        if choice := pick(text, ("zomato", "swiggy")):
            s["platform"] = choice
            return await ask("shift", "ask_shift")
        return "ask_platform", language, {}, "invalid_choice", {}
    if step == "shift":
        if choice := pick(text, SHIFT_ORDER):
            s["shift"] = choice
            return await ask("id", "ask_verification")
        return "ask_shift", language, {}, "invalid_choice", {}
    if step == "id":
        digits = re.sub(r"\s", "", text)
        if re.fullmatch(r"\d{12}", digits):
            s["id_masked"] = "X" * 8 + digits[-4:]
            return await ask("upi", "ask_upi")
        return "ask_verification", language, {}, "invalid_id", {}
    if step == "upi":
        if UPI.match(text.strip()):
            s["upi"] = text.strip()
            return await ask("pincodes", "ask_pincode")
        return "ask_upi", language, {}, "invalid_upi", {}
    if step == "pincodes":
        wanted = list(dict.fromkeys(re.findall(r"\S+", text.replace(",", " "))))[:5]
        known = {z["pincode"]: z for z in await areas.everything()}
        bad = [p for p in wanted if p not in known]
        if wanted and not bad:
            s["pincodes"] = wanted
            return await ask("plan", "ask_plan", plans=plan_text(await list_prices(), language))
        near = [z for z in known.values() if bad and z["pincode"][:2] == bad[0][:2]] or list(known.values())
        return "ask_pincode", language, {}, "invalid_pincode", dict(bad=", ".join(bad)[:60] or "?", known=", ".join(
            f"{z['area']} {z['pincode']}" for z in near[:5]))
    if step == "plan":
        quotes = await list_prices()
        if choice := pick(text, quotes):
            s["plan"] = choice["plan"]
            return await ask("pay", "ask_payment", name=choice["name"], price=f"{choice['price']:g}")
        return "ask_plan", language, dict(plans=plan_text(quotes, language)), "invalid_choice", {}
    # step == "pay"
    if text.strip().upper() != "PAY":
        quote = next(q for q in await list_prices() if q["plan"] == s["plan"])
        return "ask_payment", language, dict(name=quote["name"], price=f"{quote['price']:g}"), "invalid_choice", {}
    return (*await finish(phone, s, network, sample), None, {})


async def finish(phone: str, s: dict, network: str | None, sample: bool):
    worker_id, now = str(uuid.uuid4()), clock.utcnow()
    async with db.tx() as c:
        # Many sign-ups from one place in a day look like a fake-account farm.
        recent = await db.row(c, "SELECT COUNT(*) AS n FROM workers WHERE created_at > :t AND signup_network = :net",
                              t=now - timedelta(hours=24), net=network)
        held = recent["n"] >= HOLD_AFTER
        await db.run(c, "INSERT INTO workers (id, phone, name, platform, shift, language, upi_id, id_masked, status, signup_network, "
                        "is_sample, created_at) VALUES (:i, :p, :name, :pl, :s, :l, :u, :m, :st, :net, :sample, :n)", i=worker_id, p=phone,
                     name=f"Worker {phone[-4:]}", pl=s["platform"], s=s["shift"], l=s["language"], u=s["upi"], m=s["id_masked"],
                     st="held" if held else "active", net=network, sample=sample, n=now)
        for i, pin in enumerate(s["pincodes"], 1):
            await db.run(c, "INSERT INTO worker_pincodes VALUES (:w, :p, :i)", w=worker_id, p=pin, i=i)
    policy = await policies.buy(worker_id, s["plan"])
    await state.clear(phone)
    if held:
        return "signup_held", s["language"], {}
    name = next(q["name"] for q in await list_prices() if q["plan"] == s["plan"])
    return "onboarding_complete", s["language"], dict(plan=name, start=day(policy["covers_from"]), end=day(policy["covers_until"]))
