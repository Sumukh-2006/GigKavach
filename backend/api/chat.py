"""The chat simulator."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

import db
from api.auth import PHONE
from api.deps import limit, network, staff
from services.chat import router as chat
from services.payouts import mask_phone
from utils import clock

router = APIRouter(prefix="/chat", tags=["chat"], dependencies=[Depends(staff)])


async def _may_use(phone: str, user: dict) -> None:
    """Visitors may only chat as sample workers, or as a new made-up number."""
    if user["role"] == "admin":
        return
    sample = await db.scalar("SELECT is_sample FROM workers WHERE phone = :p", p=phone)
    if sample is None and not phone.startswith("+9100000"):
        raise HTTPException(403, "Use a sample number that starts with +91 00000")
    if sample is not None and not sample:
        raise HTTPException(403, "Visitors can only chat as sample workers")


@router.get("/contacts")
async def contacts(user: dict = Depends(staff)):
    rows = await db.fetch("SELECT w.phone, w.name, w.language, v.area, v.city, (SELECT MAX(id) FROM messages m WHERE m.phone = w.phone) AS latest FROM workers w "
                          "JOIN v_worker_summary v ON v.id = w.id WHERE w.is_sample OR :admin ORDER BY latest DESC, w.name LIMIT 40", admin=user["role"] == "admin")
    return [dict(phone=r["phone"], label=mask_phone(r["phone"]), name=r["name"], area=r["area"], city=r["city"], language=r["language"]) for r in rows]


@router.get("/{phone}/messages")
async def messages(phone: str, after: int = Query(0, ge=0), user: dict = Depends(staff)):
    await _may_use(phone, user)
    rows = await db.fetch("SELECT id, direction, channel, kind, body, buttons, status, error, created_at FROM (SELECT * FROM messages WHERE phone = :p AND id > :a "
                          "ORDER BY id DESC LIMIT 100) m ORDER BY id", p=phone, a=after)
    offline = await db.scalar("SELECT is_offline FROM simulator_phones WHERE phone = :p", p=phone)
    return dict(offline=bool(offline), messages=[dict(r, buttons=db.loads(r["buttons"]) or [], created_at=clock.iso(r["created_at"])) for r in rows])


class Inbound(BaseModel):
    phone: str = PHONE
    text: str = Field(min_length=1, max_length=500)
    key: str | None = Field(None, max_length=60)
    same_device: bool = False  # show what happens when one phone signs up many people


@router.post("/inbound", status_code=202, dependencies=[limit("chat", 120)])
async def inbound(body: Inbound, request: Request, user: dict = Depends(staff)):
    await _may_use(body.phone, user)
    # The simulator plays many phones from one browser, so the many-sign-ups check only counts them when asked to.
    await chat.receive(body.phone, body.text, channel="simulator", network=network(request) if body.same_device else None,
                       message_key=body.key and f"in:{body.phone}:{body.key}")
    return {"status": "received"}


class Offline(BaseModel):
    offline: bool


@router.put("/{phone}/offline")
async def set_offline(phone: str, body: Offline, user: dict = Depends(staff)):
    await _may_use(phone, user)
    await db.write("INSERT INTO simulator_phones VALUES (:p, :o) ON DUPLICATE KEY UPDATE is_offline = :o", p=phone, o=body.offline)
    return {"offline": body.offline}
