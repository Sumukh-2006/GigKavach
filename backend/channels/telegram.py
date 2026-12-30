"""Optional real-phone channel. Set CHAT_CHANNEL=telegram and TELEGRAM_BOT_TOKEN to use it."""
import asyncio
import logging

import httpx

import db
from channels.base import Channel, ChannelError
from config.settings import get_settings
from utils import clock

log = logging.getLogger("gigkavach.telegram")
_transport = None  # tests replace this


async def call(method: str, wait: float = 40, **body) -> dict:
    # The address contains the bot token, so errors are re-raised without it.
    try:
        async with httpx.AsyncClient(timeout=wait, transport=_transport) as http:
            r = await http.post(f"https://api.telegram.org/bot{get_settings().TELEGRAM_BOT_TOKEN}/{method}", json=body)
    except httpx.HTTPError as e:
        raise ChannelError(f"Telegram unreachable ({type(e).__name__})") from None
    answer = r.json()
    if not answer.get("ok"):
        if r.status_code == 429:
            await asyncio.sleep(min(30, answer.get("parameters", {}).get("retry_after", 1)))
        raise ChannelError(f"Telegram refused: {answer.get('description', r.status_code)}")
    return answer["result"]


class TelegramChannel(Channel):
    name = "telegram"

    async def send(self, phone, text, buttons=None):
        chat = await db.scalar("SELECT chat_id FROM telegram_links WHERE phone = :p", p=phone)
        if chat is None:
            raise ChannelError("This phone isn't linked to Telegram")
        extra = {}
        if buttons:
            extra["reply_markup"] = {"inline_keyboard": [[{"text": b["label"], "callback_data": b["send"][:64]}] for b in buttons]}
        await call("sendMessage", chat_id=chat, text=text, **extra)
        return "delivered"


async def handle(update: dict) -> None:
    from services.chat import router
    pressed = update.get("callback_query")
    message = pressed["message"] if pressed else update.get("message") or {}
    if message.get("chat", {}).get("type") != "private":
        return
    chat = message["chat"]["id"]
    if pressed:
        await call("answerCallbackQuery", callback_query_id=pressed["id"])
    contact = message.get("contact") if not pressed else None
    # Only accept the sender's own number, not someone else's contact card.
    if contact and contact.get("user_id") == message["from"]["id"]:
        phone = "+" + contact["phone_number"].lstrip("+")
        await db.write("INSERT INTO telegram_links VALUES (:p, :c, :n) ON DUPLICATE KEY UPDATE phone = :p, chat_id = :c", p=phone, c=chat, n=clock.utcnow())
        await call("sendMessage", chat_id=chat, text="Linked. Send JOIN to sign up, or HELP.", reply_markup={"remove_keyboard": True})
        return
    phone = await db.scalar("SELECT phone FROM telegram_links WHERE chat_id = :c", c=chat)
    if phone is None:
        await call("sendMessage", chat_id=chat, text="Welcome to GigKavach. Share your phone number to begin.",
                   reply_markup={"keyboard": [[{"text": "Share phone number", "request_contact": True}]], "resize_keyboard": True})
        return
    text = pressed["data"] if pressed else message.get("text", "")
    if text:
        await router.receive(phone, text, channel="telegram", message_key=f"tg:{update['update_id']}")


async def poll(offset: int) -> int:
    """Wait for new messages. Telegram keeps unread ones for a day, so a short outage loses none."""
    for update in await call("getUpdates", timeout=30, offset=offset, limit=50, allowed_updates=["message", "callback_query"]):
        try:
            await handle(update)
        except (ChannelError, KeyError):
            log.exception("could not handle a Telegram message")
        offset = update["update_id"] + 1
    return offset
