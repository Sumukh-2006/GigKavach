"""How a message reaches a worker. CHAT_CHANNEL picks one; the rest of the backend doesn't care."""


class ChannelError(Exception):
    """The message could not be delivered this way."""


class Channel:
    name = ""

    async def send(self, phone: str, text: str, buttons: list[dict] | None = None) -> str:
        """Deliver, returning the new status: sent or delivered."""
        raise NotImplementedError


def get_channel() -> Channel:
    from config.settings import get_settings
    if get_settings().CHAT_CHANNEL == "telegram":
        from channels.telegram import TelegramChannel
        return TelegramChannel()
    from channels.simulator import SimulatorChannel
    return SimulatorChannel()
