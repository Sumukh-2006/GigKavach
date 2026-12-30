import sys
import os
import asyncio
import json
from datetime import datetime, timezone, timedelta

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.fraud_detector import FraudDetector
from services.fraud_service import FraudDetectionService
from ml.fraud_features_engineering import FraudFeaturesEngineer

async def run_brutal_simulation():
    print("🚀 STARTING BRUTAL E2E SIMULATION...")
    
    # Init
    detector = FraudDetector()
    service = FraudDetectionService()
    
    # TEST CASE 1: THE "LAZY / FORGETFUL" WORKER
    # No START command, no telemetry pulses.
    lazy_claim = {
        "worker_id": "W-123",
        "claim_id": "C-LAZY",
        "dci_score": 75,
        "gps_coordinates": [12.97, 77.59],
        "ip_location": [12.97, 77.65] # 6km mismatch
    }
    
    lazy_result = detector.detect_fraud(lazy_claim)
    print(f"\n[CASE 1: NO TELEMETRY] Decision: {lazy_result['decision']} | Score: {lazy_result['fraud_score']}")
    # Assert: Should stay in FLAG_50 or BLOCK territory because entropy is 0
    if lazy_result['decision'] == 'APPROVE':
        print("❌ FAILURE: Lazy worker without telemetry should NOT be approved.")
    else:
        print("✅ SUCCESS: System correctly suspicious of lack of telemetry.")

    # TEST CASE 2: THE "SPOOFER" (ROBOT)
    # Started work, but pulses are perfectly identical (Robot)
    robot_claim = {
        "worker_id": "W-ROBOT",
        "claim_id": "C-ROBOT",
        "dci_score": 75,
        "telemetry_pulses": [
            {"lat": 12.97, "lon": 77.59, "timestamp": "12:00"},
            {"lat": 12.97, "lon": 77.59, "timestamp": "12:10"},
            {"lat": 12.97, "lon": 77.59, "timestamp": "12:20"},
        ]
    }
    
    robot_result = detector.detect_fraud(robot_claim)
    print(f"\n[CASE 2: ROBOT PULSES] Decision: {robot_result['decision']} | Score: {robot_result['fraud_score']}")
    if robot_result['decision'] == 'BLOCK' or robot_result['fraud_score'] > 0.8:
        print("✅ SUCCESS: Robot spoofing detected via zero entropy.")
    else:
        print("❌ FAILURE: Robot bypassed the entropy check.")

    # TEST CASE 3: THE "REAL WORKER"
    # Natural jitter in pulses
    human_claim = {
        "worker_id": "W-HUMAN",
        "claim_id": "C-HUMAN",
        "dci_score": 70,
        "telemetry_pulses": [
            {"lat": 12.9701, "lon": 77.5901, "timestamp": "12:00"},
            {"lat": 12.9702, "lon": 77.5903, "timestamp": "12:10"},
            {"lat": 12.9699, "lon": 77.5899, "timestamp": "12:20"},
        ]
    }
    
    human_result = detector.detect_fraud(human_claim)
    print(f"\n[CASE 3: HUMAN PULSES] Decision: {human_result['decision']} | Score: {human_result['fraud_score']}")
    if human_result['decision'] == 'APPROVE':
        print("✅ SUCCESS: Genuine behavioral variance approved.")
    else:
        print(f"❌ FAILURE: Genuine worker flagged ({human_result['fraud_type']}).")

    print("\n--- FINAL AUDIT ---")
    print("Does any function look hardcoded? Scanning...")
    # Checking the heuristic engine for hardcoded bits we fixed
    test_features = {"gps_movement_entropy": 1.0, "gps_ip_distance_km": 0.0}
    h_score = detector._calculate_heuristic_score(test_features)
    print(f"Heuristic Scale Test (Perfect Case): {h_score}") # Should be low
    
    print("\n🏁 SIMULATION COMPLETE.")

if __name__ == "__main__":
    asyncio.run(run_brutal_simulation())
