import db
from channels.base import Channel, ChannelError


class SimulatorChannel(Channel):
    name = "simulator"

    async def send(self, phone, text, buttons=None):
        if await db.scalar("SELECT is_offline FROM simulator_phones WHERE phone = :p", p=phone):
            raise ChannelError("The phone is offline")
        return "delivered"
