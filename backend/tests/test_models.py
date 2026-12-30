import json
from pathlib import Path

import numpy as np
import pytest

from ml import features, models, train


def test_every_model_loads_with_the_pinned_libraries():
    assert models.status() == {"payout": True, "fraud": True, "premium": True}


def test_training_and_live_use_build_identical_features():
    frame, _ = train.fraud_data(200)
    live = np.vstack([features.fraud_row(**r) for r in frame])
    assert np.array_equal(live, train.fraud_matrix(frame))


def test_scores_were_measured_on_held_out_data():
    card = json.loads((Path(models.__file__).parent / "saved" / "model_card.json").read_text())
    assert card["data"].startswith("Synthetic")
    assert card["payout"]["test_r2"] > 0.7 and card["fraud"]["test_recall"] > 0.6 and card["premium"]["test_r2"] > 0.7


def test_multiplier_stays_in_range_and_falls_back_to_one(monkeypatch):
    args = dict(score=95, hour=13, weekday=4, month=7, city="Bengaluru", cause="weather")
    m, source = models.payout_multiplier(**args)
    assert 1 <= m <= 5 and source == "model"
    monkeypatch.setattr(models, "_load", lambda name: None)
    assert models.payout_multiplier(**args) == (1.0, "fallback")
    assert models.premium_discount(gig_score=95, avg_dci=10, max_dci=20, shift="day") == 0.0


def test_better_trust_score_never_costs_more():
    d = [models.premium_discount(gig_score=g, avg_dci=20, max_dci=30, shift="day") for g in (50, 75, 85, 95)]
    assert d[0] == 0 and d == sorted(d) and d[-1] <= 0.30


@pytest.mark.parametrize("change,limit", [({}, 0.30), (dict(speed_kmh=900, zone_pct=0.1, device_workers=5, claims_30d=12, account_days=2), None)])
def test_fraud_score_separates_honest_from_suspicious(change, limit):
    honest = dict(pings=8, zone_pct=1.0, speed_kmh=20, device_workers=1, account_days=200, claims_7d=1, claims_30d=1,
                  gig_score=85, payout_ratio=0.3, networks=1)
    score = models.fraud_score(features.fraud_row(**{**honest, **change}))
    assert score < 0.30 if limit else score > 0.70
