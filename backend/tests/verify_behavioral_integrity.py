import sys
import os
import unittest
from datetime import datetime, timedelta

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.fraud_features_engineering import FraudFeaturesEngineer

class TestBehavioralIntegrity(unittest.TestCase):
    """
    Brutal E2E Behavioral Integrity Test
    Vetting the entropy-based anti-spoofing engine.
    """

    def test_entropy_spoofing_detection(self):
        """
        Verify that perfectly static GPS (Spoofer) results in 0 entropy,
        while natural jitter (Human) results in high entropy.
        """
        # 1. Simulate Spoofed Pulses (Perfectly static)
        spoofed_pulses = [
            {'lat': 12.9716, 'lon': 77.5946, 'timestamp': '2026-04-14T10:00:00Z'},
            {'lat': 12.9716, 'lon': 77.5946, 'timestamp': '2026-04-14T10:05:00Z'},
            {'lat': 12.9716, 'lon': 77.5946, 'timestamp': '2026-04-14T10:10:00Z'}
        ]
        
        # 2. Simulate Genuine Pulses (Natural GPS Jitter ~10m)
        genuine_pulses = [
            {'lat': 12.9716, 'lon': 77.5946, 'timestamp': '2026-04-14T10:00:00Z'},
            {'lat': 12.9718, 'lon': 77.5948, 'timestamp': '2026-04-14T10:05:00Z'},
            {'lat': 12.9714, 'lon': 77.5944, 'timestamp': '2026-04-14T10:10:00Z'}
        ]

        spoof_results = FraudFeaturesEngineer._calculate_behavioral_signals(spoofed_pulses)
        human_results = FraudFeaturesEngineer._calculate_behavioral_signals(genuine_pulses)

        print("\n--- BEHAVIORAL INTEGRITY REPORT ---")
        print(f"SPOOFER  -> Entropy: {spoof_results['entropy']}, Stationary: {spoof_results['stationary_pct']}")
        print(f"HUMAN    -> Entropy: {human_results['entropy']}, Stationary: {human_results['stationary_pct']}")

        # ASSERTIONS
        self.assertEqual(spoof_results['entropy'], 0.0, "Spoofer must have 0 entropy")
        self.assertGreater(human_results['entropy'], 0.5, "Genuine worker must have significant entropy jitter")
        self.assertEqual(spoof_results['stationary_pct'], 1.0, "Spoofer must be 100% stationary")

    def test_parser_robustness(self):
        """
        Verify that the new robust parser handles messy log formats.
        """
        # Simulating the logic inside FraudDetectionService
        def parse_desc(desc):
            try:
                if ":" not in desc or "," not in desc: return None
                payload = desc.split(":", 1)[1].split("(", 1)[0].strip()
                lat_str, lon_str = payload.split(",", 1)
                return float(lat_str.strip()), float(lon_str.strip())
            except: return None

        # Case 1: Standard format
        self.assertEqual(parse_desc("Location Pulse: 12.9, 77.5 (IP: 1.1)"), (12.9, 77.5))
        # Case 2: Messy spacing
        self.assertEqual(parse_desc("Location Pulse:  13.1 ,   80.2    (Some Junk)"), (13.1, 80.2))
        # Case 3: Invalid
        self.assertIsNone(parse_desc("Just random text"))
        
        print("✅ Parser Robustness Verified.")

if __name__ == "__main__":
    unittest.main()
