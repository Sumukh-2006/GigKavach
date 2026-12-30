"""Where a phone is in a conversation. Kept in Redis, with a MySQL copy for when Redis is down."""
from datetime import timedelta

import cache
import db
from utils import clock

HOURS = 24


async def load(phone: str) -> dict | None:
    held = await cache.get(f"onboarding:{phone}")
    if held is None:
        row = await db.one("SELECT state FROM onboarding_states WHERE phone = :p AND expires_at > :n", p=phone, n=clock.utcnow())
        held = db.loads(row["state"]) if row else None
    return held


async def save(phone: str, state: dict) -> None:
    await db.write("INSERT INTO onboarding_states VALUES (:p, :s, :e) ON DUPLICATE KEY UPDATE state = :s, expires_at = :e",
                   p=phone, s=state, e=clock.utcnow() + timedelta(hours=HOURS))
    if not await cache.put(f"onboarding:{phone}", state, HOURS * 3600):
        await cache.drop(f"onboarding:{phone}")


async def clear(phone: str) -> None:
    await db.write("DELETE FROM onboarding_states WHERE phone = :p", p=phone)
    await cache.drop(f"onboarding:{phone}")
