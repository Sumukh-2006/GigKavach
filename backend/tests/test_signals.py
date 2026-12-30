import httpx
import pytest

import cache
from config.settings import get_settings
from services import signals
from tests import factories as f

def reset():
    signals._breakers.clear()
    signals._memory.clear()


async def make_stale():
    """Pretend every reading was fetched long enough ago to need fetching again."""
    await cache.client().flushdb()
    for reading in signals._memory.values():
        reading["fetched"] = 0


ZONE = dict(pincode=f.PIN, city="Bengaluru", state="Karnataka", lat=12.93, lng=77.62)


@pytest.fixture
def web(monkeypatch):
    """Answers for each outside site; a missing one behaves as if it is down."""
    answers = {}

    def handle(request):
        for part, reply in answers.items():
            if part in str(request.url):
                return reply(request) if callable(reply) else reply
        raise httpx.ConnectError("down")
    monkeypatch.setattr(get_settings(), "LIVE_SIGNALS", True)
    monkeypatch.setattr(signals, "_transport", httpx.MockTransport(handle))
    reset()
    yield answers
    reset()


def weather(rain=0, temp=28, interval=900):
    return httpx.Response(200, json={"current": {"interval": interval, "precipitation": rain, "temperature_2m": temp}})


AIR = httpx.Response(200, json={"current": {"us_aqi": 154}})


def news(*titles, hours_ago=1):
    from email.utils import format_datetime
    from datetime import datetime, timedelta, timezone
    when = format_datetime(datetime.now(timezone.utc) - timedelta(hours=hours_ago))
    items = "".join(f"<item><title>{t}</title><pubDate>{when}</pubDate></item>" for t in titles)
    return httpx.Response(200, text=f"<rss version='2.0'><channel>{items}</channel></rss>")


async def test_readings_come_from_the_sources(web):
    web.update({"//api.open-meteo.com": weather(rain=6, temp=40), "air-quality": AIR, "thehindu": news("Karnataka bandh called for tomorrow")})
    r = await signals.collect(ZONE)
    # 6 mm in 15 minutes is 24 mm an hour; 40 degrees is halfway up the heat scale.
    assert r["scores"] == dict(weather=70, aqi=40, heat=75, social=35, platform=None)
    assert r["weather_ok"] and not r["official_alert"]


async def test_old_or_unrelated_news_is_ignored(web):
    web.update({"//api.open-meteo.com": weather(), "air-quality": AIR, "thehindu": news("Bandh cripples city", hours_ago=30)})
    assert (await signals.collect(ZONE))["scores"]["social"] == 0
    reset()
    await cache.client().flushdb()
    web["thehindu"] = news("Metro line to open next month")
    assert (await signals.collect(ZONE))["scores"]["social"] == 0


async def test_a_failed_source_uses_the_last_good_reading_and_says_so(web):
    web.update({"//api.open-meteo.com": weather(rain=20), "air-quality": AIR, "thehindu": news()})
    await signals.collect(ZONE)
    del web["//api.open-meteo.com"]
    await make_stale()
    r = await signals.collect(ZONE)
    assert r["scores"]["weather"] == 100 and r["detail"]["weather"]["old"] is True and r["weather_ok"]


async def test_a_source_with_no_reading_is_missing_not_invented(web):
    web.update({"//api.open-meteo.com": weather(), "thehindu": news()})
    r = await signals.collect(ZONE)
    assert r["scores"]["aqi"] is None


async def test_weather_down_counts_as_an_outage_only_if_our_internet_works(web):
    web["thehindu"] = news()
    assert (await signals.collect(ZONE))["weather_ok"] is False
    reset()
    await cache.client().flushdb()
    web.clear()
    r = await signals.collect(ZONE)
    assert r["weather_ok"] is True and r["detail"]["offline"] is True


async def test_a_dead_source_is_skipped_for_a_minute(web):
    calls = []

    def dead(request):
        calls.append(1)
        return httpx.Response(500)
    web.update({"//api.open-meteo.com": dead, "air-quality": AIR, "thehindu": news()})
    for _ in range(6):
        await signals.collect(ZONE)
    assert len(calls) == 3


CAP = ("<alert xmlns='urn:oasis:names:tc:emergency:cap:1.2'><info><event>Heavy Rain</event><severity>{s}</severity>"
       "<area><areaDesc>Bengaluru Urban</areaDesc></area></info></alert>")


@pytest.mark.parametrize("severity,expected", [("Extreme", True), ("Moderate", False)])
async def test_only_an_extreme_official_alert_overrides(web, severity, expected):
    feed = news("Extremely heavy rain very likely over Bengaluru Urban").text.replace(
        "<pubDate>", "<link>https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=123</link><pubDate>")
    web.update({"//api.open-meteo.com": weather(), "air-quality": AIR, "thehindu": news(), "rss_india": httpx.Response(200, text=feed),
                "FetchXMLFile": httpx.Response(200, text=CAP.format(s=severity))})
    r = await signals.collect(ZONE)
    assert r["official_alert"] is expected
    if expected:
        assert r["alert_cause"] == "weather"


async def test_live_signals_can_be_switched_off():
    reset()
    await cache.client().flushdb()
    r = await signals.collect(ZONE)
    assert r["weather_ok"] and all(v is None for v in r["scores"].values())
