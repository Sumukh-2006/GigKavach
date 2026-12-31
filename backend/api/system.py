"""Health, live updates and payment webhooks."""
import asyncio
import hashlib
import hmac
import json
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse, StreamingResponse

import cache
import db
from api.deps import staff
from config.settings import get_settings
from ml import models
from queueing import jobs
from utils import clock

router = APIRouter(tags=["system"])


async def _mysql_up() -> bool:
    try:
        async with asyncio.timeout(4), db.tx() as c:
            await db.run(c, "SELECT 1")
        return True
    except (db.DatabaseDown, asyncio.TimeoutError):
        return False


@router.get("/alive")
async def alive():
    """This process is running. The front door uses it, so pages still open when a database is down."""
    return {"status": "ok"}


@router.get("/health")
async def health():
    mysql, redis = await asyncio.gather(_mysql_up(), cache.ping())
    status = "ok" if mysql and redis else "degraded" if mysql else "down"
    return JSONResponse(dict(status=status, mysql=mysql, redis=redis), 200 if mysql else 503)


@router.get("/health/detail", dependencies=[Depends(staff)])
async def health_detail():
    now = clock.utcnow()
    mysql, redis = await asyncio.gather(_mysql_up(), cache.ping())
    queue = {r["status"]: r["n"] for r in await db.fetch("SELECT status, COUNT(*) AS n FROM outbox GROUP BY status")}
    seen = await db.fetch("SELECT name, kind, detail, seen_at FROM heartbeats WHERE seen_at > :t ORDER BY kind, name", t=now - timedelta(seconds=45))
    checked = await db.one("SELECT MAX(last_checked_at) AS latest, SUM(weather_down_since IS NOT NULL) AS down FROM zones")
    lag = None
    if db.standby():
        lag = await _standby_lag()
    return dict(mysql=mysql, redis=redis, models=models.status(), queue=dict(waiting=queue.get("pending", 0) + queue.get("queued", 0), failed=queue.get("dead", 0)),
                processes=[dict(p, seen_at=clock.iso(p["seen_at"])) for p in seen], last_check=clock.iso(checked["latest"]), weather_down=int(checked["down"] or 0),
                standby=lag, live_signals=get_settings().LIVE_SIGNALS, payments=get_settings().PAYMENT_GATEWAY, chat=get_settings().CHAT_CHANNEL)


async def _standby_lag() -> dict:
    """How far behind the standby copy is, using the newest heartbeat each side has."""
    try:
        async with asyncio.timeout(4), db.standby().connect() as c:
            copied = (await db.row(c, "SELECT MAX(seen_at) AS t FROM heartbeats"))["t"]
        newest = await db.scalar("SELECT MAX(seen_at) FROM heartbeats")
        return dict(up=True, seconds_behind=round(max(0, (newest - copied).total_seconds()), 1) if newest and copied else 0)
    except Exception:
        return dict(up=False, seconds_behind=None)


@router.post("/live/ticket", dependencies=[Depends(staff)])
async def live_ticket():
    """The browser can't send a login header on a live stream, so it swaps its login for a one-time ticket."""
    ticket = secrets.token_urlsafe(16)
    if not await cache.put(f"ticket:{ticket}", 1, 30):
        raise HTTPException(503, "Live updates are off; the page will refresh by itself")
    return {"ticket": ticket}


@router.get("/live")
async def live(request: Request, ticket: str = Query("", max_length=60)):
    if not ticket or not await cache.attempt(lambda r: r.getdel(f"ticket:{ticket}")):
        raise HTTPException(401, "Please log in")

    async def stream():
        yield "retry: 3000\nevent: ready\ndata: {}\n\n"
        try:
            async with cache.client().pubsub() as listener:
                await listener.subscribe("live")
                while not await request.is_disconnected():
                    message = await listener.get_message(ignore_subscribe_messages=True, timeout=10)
                    yield f"data: {message['data']}\n\n" if message else ": still here\n\n"
        except cache.DOWN:
            return  # the browser notices and falls back to refreshing every 15 seconds
    return StreamingResponse(stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/webhooks/payments")
async def payment_webhook(request: Request, x_razorpay_signature: str = Header(""), x_razorpay_event_id: str = Header("")):
    secret, raw = get_settings().WEBHOOK_SECRET, await request.body()
    expected = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    if not secret or not hmac.compare_digest(expected.encode(), x_razorpay_signature.encode()):
        raise HTTPException(401, "Invalid signature")
    if not x_razorpay_event_id:
        raise HTTPException(400, "Missing event id")
    body = json.loads(raw)
    entity = body.get("payload", {}).get("payout", {}).get("entity", {})
    async with db.tx() as c:
        r = await db.run(c, "INSERT IGNORE INTO processed_webhooks VALUES (:i, :n)",
                         i=x_razorpay_event_id[:100], n=clock.utcnow())
        if r.rowcount != 1:
            return {"status": "repeat"}
        # The message is only a hint to look the payment up; it never marks anything paid by itself.
        payout_id = str(entity.get("reference_id", ""))[:36]
        if await db.row(c, "SELECT id FROM payouts WHERE id = :i AND status = 'sending'", i=payout_id):
            await db.run(c, "UPDATE payouts SET next_attempt_at = NULL WHERE id = :i", i=payout_id)
            await jobs.enqueue(c, "payouts", "payouts.send", {"payout_id": payout_id}, key=f"hook:{x_razorpay_event_id[:90]}")
    return {"status": "accepted"}
