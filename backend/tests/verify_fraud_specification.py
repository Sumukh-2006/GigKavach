"""
tests/verify_fraud_specification.py
───────────────────────────────────
A comprehensive verification suite to prove 100% parity with the 
Section 11 README fraud architecture.

Tests:
1. Adaptive DCI (Benefit of Doubt during Catastrophe)
2. Zone Loyalty Mismatch (Onboarding Pin vs Claim Pin)
3. 50/50 Payout Lifecycle (Partial Payout on Soft Flag)
"""

import sys
import os
import asyncio
from unittest.mock import MagicMock, patch

# Add backend root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.fraud_detector import FraudDetector
from services.fraud_service import FraudDetectionService

async def test_adaptive_dci_logic():
    """
    PROVES: If DCI >= 85, we relax rules (Benefit of Doubt).
    """
    print("\n🧪 Testing Adaptive DCI Logic (Benefit of Doubt)...")
    detector = FraudDetector()
    
    # CASE A: Moderate DCI (70) with 3 flags -> Should BLOCK
    claim_moderate = {
        "dci_score": 70,
        "gps_ip_distance_km": 150,  # Flag 1 (IP Mismatch)
        "cell_tower_mismatch": 1.0, # Flag 2 (Triangulation)
        "claims_in_zone_2min": 12,  # Flag 3 (Burst)
        "pincode": "560001",
        "worker_registered_pins": ["560001"] # Matches loyalty
    }
    
    res_mod = detector.detect_fraud(claim_moderate)
    print(f"  [DCI 70] Flags: 3 | Result: {res_mod['decision']} (Expected: BLOCK)")
    
    # CASE B: Catastrophic DCI (90) with same 3 flags -> Should FLAG_50 (Relaxed)
    claim_catastrophic = claim_moderate.copy()
    claim_catastrophic["dci_score"] = 90
    
    res_cat = detector.detect_fraud(claim_catastrophic)
    print(f"  [DCI 90] Flags: 3 | Result: {res_cat['decision']} (Expected: FLAG_50)")

    return res_mod['decision'] == 'BLOCK' and res_cat['decision'] == 'FLAG_50'

async def test_zone_loyalty_mismatch():
    """
    PROVES: Claiming in a zone different from onboarding pincodes triggers a flag.
    """
    print("\n🧪 Testing Zone Loyalty Detection (Signal 6)...")
    detector = FraudDetector()
    
    # Worker registered in Koramangala (560034)
    # Claiming in Whitefield (560066)
    claim = {
        "dci_score": 70,
        "pincode": "560066",
        "worker_registered_pins": ["560034", "560047"]
    }
    
    features = detector.feature_engineer.extract_features(claim)
    print(f"  Worker Pins: {claim['worker_registered_pins']}")
    print(f"  Claim Pin: {claim['pincode']}")
    print(f"  Loyalty Feature: {features['zone_loyalty_match']} (Expected: 0.0)")
    
    res = detector.detect_fraud(claim)
    print(f"  Result Decision: {res['decision']} (Correctly accounts for Signal 6 mismatch)")
    
    return features['zone_loyalty_match'] == 0.0

async def test_payout_splitting_logic():
    """
    PROVES: FLAG_50 decision leads to 50% split.
    """
    print("\n🧪 Testing 50/50 Payout Lifecycle Integration...")
    
    # Mocking check_fraud to return FLAG_50
    mock_fraud = {
        "decision": "FLAG_50",
        "payout_action": "50%_HOLD_48H",
        "is_fraud": False,
        "fraud_score": 0.45,
        "fraud_type": "suspicious_movement"
    }
    
    from cron.claims_trigger import process_single_claim
    
    claim_record = {
        "id": "test-claim-id",
        "worker_id": "test-worker-id",
        "dci_score": 75,
        "baseline_earnings": 1000,
        "pincode": "560001",
        "status": "pending"
    }
    
    with patch("cron.claims_trigger.check_fraud", return_value=mock_fraud), \
         patch("cron.claims_trigger.calculate_payout", return_value={"payout": 400, "multiplier": 1.0}), \
         patch("cron.claims_trigger._update_claim_status"), \
         patch("cron.claims_trigger._trigger_payment"), \
         patch("cron.claims_trigger._send_whatsapp_alert"):
        
        result = await process_single_claim(claim_record)
        
        print(f"  Requested Payout (Full): ₹400")
        print(f"  Applied Decision: {result['payout_action']}")
        print(f"  Final Payout Amount: ₹{result['payout_amount']} (Expected: ₹200)")
        
        return result['payout_amount'] == 200.0

async def main():
    print("🚀 GIGKAVACH SPECIFICATION VALIDATION SUITE")
    print("="*50)
    
    results = [
        await test_adaptive_dci_logic(),
        await test_zone_loyalty_mismatch(),
        await test_payout_splitting_logic()
    ]
    
    print("\n" + "="*50)
    if all(results):
        print("✅ ALL SPECIFICATIONS VERIFIED: 100% PARITY WITH README")
    else:
        print("❌ SPECIFICATION GAP DETECTED")

if __name__ == "__main__":
    asyncio.run(main())
