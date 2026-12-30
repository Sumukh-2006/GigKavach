"""Saves outgoing messages and delivers them. A failed message never affects a payment."""
import logging

import cache
import db
from channels.base import ChannelError, get_channel
from channels.sms_mock import SmsMockChannel
from queueing import jobs
from services.texts import render
from utils import clock

log = logging.getLogger("gigkavach.messages")


async def queue(c, worker_id: str, kind: str, key: str | None = None, buttons: list | None = None, **values) -> None:
    w = await db.row(c, "SELECT phone, language FROM workers WHERE id = :w", w=worker_id)
    text, default_buttons = render(kind, w["language"], **values)
    await queue_text(c, w["phone"], text, kind=kind, worker_id=worker_id, key=key, buttons=buttons or default_buttons)


async def queue_text(c, phone: str, text: str, kind: str, worker_id: str | None = None, key: str | None = None, buttons=None) -> None:
    r = await db.run(c, "INSERT INTO messages (worker_id, phone, direction, channel, kind, body, buttons, status, dedupe_key, created_at) "
                        "VALUES (:w, :p, 'out', :ch, :k, :b, :bt, 'queued', :d, :n) ON DUPLICATE KEY UPDATE messages.id = messages.id",
                     w=worker_id, p=phone, ch=get_channel().name, k=kind, b=text, bt=buttons or None, d=key, n=clock.utcnow())
    if r.rowcount == 1 and r.lastrowid:
        await jobs.enqueue(c, "messages", "messages.deliver", {"message_id": r.lastrowid}, key=f"msg:{r.lastrowid}")


@jobs.handler("messages.deliver")
async def deliver(payload: dict) -> None:
    m = await db.one("SELECT * FROM messages WHERE id = :i", i=payload["message_id"])
    if not m or m["status"] != "queued":
        return
    try:
        status = await get_channel().send(m["phone"], m["body"], db.loads(m["buttons"]))
        await db.write("UPDATE messages SET status = :s WHERE id = :i", s=status, i=m["id"])
    except ChannelError as e:
        await _fall_back_to_sms(m, str(e))
    await cache.publish("chat", phone=m["phone"])


async def _fall_back_to_sms(m: dict, reason: str) -> None:
    sms = SmsMockChannel()
    status = await sms.send(m["phone"], m["body"])
    async with db.tx() as c:
        await db.run(c, "UPDATE messages SET status = 'failed', error = :e WHERE id = :i", e=reason[:200], i=m["id"])
        await db.run(c, "INSERT INTO messages (worker_id, phone, direction, channel, kind, body, status, dedupe_key, created_at) "
                        "VALUES (:w, :p, 'out', 'sms', :k, :b, :s, :d, :n) ON DUPLICATE KEY UPDATE messages.id = messages.id",
                     w=m["worker_id"], p=m["phone"], k=m["kind"], b=m["body"], s=status, d=f"sms:{m['id']}", n=clock.utcnow())
