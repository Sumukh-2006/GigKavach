"""Turns five signals into one 0-100 disruption score (DCI), using each city's weights."""
from config.city_dci_weights import get_city_weights

SIGNALS = ("weather", "aqi", "heat", "social", "platform")
SEVERITY_TIERS = ((95, "catastrophic"), (80, "critical"), (65, "high"), (50, "moderate"), (30, "low"), (0, "none"))
OFFICIAL_ALERT_SCORE = 95


def calculate_dci(scores: dict[str, float | None], city: str, official_alert: bool = False) -> int:
    """A missing signal (None) is left out and the others are re-weighted.

    An official red alert sets the score to 95: the weights alone can't reach
    65 from one extreme signal, however severe it is.
    """
    if official_alert:
        return OFFICIAL_ALERT_SCORE
    weights = get_city_weights(city)
    known = {s: scores[s] for s in SIGNALS if scores.get(s) is not None}
    total = sum(weights[s] for s in known)
    if not total:
        return 0
    return min(100, max(0, round(sum(v * weights[s] for s, v in known.items()) / total)))


def get_severity_tier(score: int) -> str:
    return next(name for floor, name in SEVERITY_TIERS if score >= floor)
