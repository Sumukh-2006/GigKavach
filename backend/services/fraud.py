"""Three stages: fixed rules, an anomaly model, then a classifier.

Missing location data can only ever lead to a review, never to a block.
"""
from datetime import datetime, timedelta
from math import asin, cos, radians, sin, sqrt

import db
from ml import features, models

MIN_PINGS = 3
APPROVE_BELOW, BLOCK_FROM = 0.30, 0.70
IMPOSSIBLE_KMH = 200


def distance_km(a_lat, a_lng, b_lat, b_lng) -> float:
    p = radians(b_lat - a_lat), radians(b_lng - a_lng)
    h = sin(p[0] / 2) ** 2 + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(p[1] / 2) ** 2
    return 12742 * asin(sqrt(h))


def _speeds(pings: list[dict]) -> list[float]:
    out = []
    for a, b in zip(pings, pings[1:]):
        hours = max((b["created_at"] - a["created_at"]).total_seconds(), 60) / 3600
        out.append(distance_km(a["lat"], a["lng"], b["lat"], b["lng"]) / hours)
    return out


async def gather(claim: dict, end: datetime, payout_ratio: float) -> tuple[dict, dict]:
    pings = await db.fetch("SELECT lat, lng, pincode, network, is_mocked, created_at FROM telemetry_pings WHERE worker_id = :w "
                           "AND created_at BETWEEN :a AND :b ORDER BY created_at",
                           w=claim["worker_id"], a=claim["started_at"] - timedelta(hours=1), b=end)
    w = await db.one("SELECT w.gig_score, w.created_at, w.device_id, (SELECT COUNT(*) FROM workers d WHERE d.device_id = w.device_id) AS sharing, "
                     "(SELECT COUNT(*) FROM claims c WHERE c.worker_id = w.id AND c.created_at > :now - INTERVAL 7 DAY AND c.id <> :id) AS c7, "
                     "(SELECT COUNT(*) FROM claims c WHERE c.worker_id = w.id AND c.created_at > :now - INTERVAL 30 DAY AND c.id <> :id) AS c30 "
                     "FROM workers w WHERE w.id = :w", w=claim["worker_id"], now=claim["created_at"], id=claim["id"])
    speeds = _speeds(pings)
    values = dict(pings=len(pings), zone_pct=sum(p["pincode"] == claim["pincode"] for p in pings) / len(pings) if pings else 1.0,
                  speed_kmh=max(speeds, default=0), device_workers=max(1, w["sharing"]),
                  account_days=(claim["created_at"] - w["created_at"]).days, claims_7d=w["c7"], claims_30d=w["c30"],
                  gig_score=w["gig_score"], payout_ratio=payout_ratio, networks=len({p["network"] for p in pings if p["network"]}) or 1)
    facts = dict(mocked=sum(bool(p["is_mocked"]) for p in pings), jumps=sum(s > IMPOSSIBLE_KMH for s in speeds))
    return values, facts


def check_rules(v: dict, facts: dict) -> list[dict]:
    flags = []

    def flag(rule, severity, detail):
        flags.append(dict(rule=rule, severity=severity, detail=detail))
    if facts["mocked"] >= MIN_PINGS:
        flag("mock_location", "block", "The phone reported a fake-location app")
    elif facts["mocked"]:
        flag("mock_location", "review", "One or two location readings looked fake")
    if v["device_workers"] >= 3:
        flag("shared_device", "block", f"{v['device_workers']} accounts use the same phone")
    elif v["device_workers"] == 2:
        flag("shared_device", "review", "Two accounts use the same phone")
    if facts["jumps"] >= 2:
        flag("impossible_travel", "block", "Location jumped faster than anyone can travel, more than once")
    elif facts["jumps"]:
        flag("impossible_travel", "review", "One location reading jumped too far")
    if v["pings"] < MIN_PINGS:
        flag("little_location_data", "info", "Too few location readings to confirm the area")
    elif v["zone_pct"] < 0.5:
        flag("zone_mismatch", "review", "Most location readings were outside the affected area")
    return flags


async def judge(claim: dict, end: datetime, payout_ratio: float) -> dict:
    values, facts = await gather(claim, end, payout_ratio)
    flags = check_rules(values, facts)
    score = models.fraud_score(features.fraud_row(**values))
    severities = {f["severity"] for f in flags}
    enough = values["pings"] >= MIN_PINGS
    if "block" in severities:
        decision = "blocked"
    elif score is not None and score >= BLOCK_FROM and enough:
        decision = "blocked"
        flags.append(dict(rule="model", severity="block", detail="The pattern closely matches known fraud"))
    elif severities or (score is not None and score >= APPROVE_BELOW):
        decision = "review"
        if not flags:
            flags.append(dict(rule="model", severity="review", detail="The pattern is unusual"))
    else:
        decision = "approved"
    return dict(decision=decision, flags=flags, reasons=[f["detail"] for f in sorted(flags, key=lambda f: f["severity"] != "block")],
                score=score, source="rules" if score is None else "model", suspicious="review" in severities)
