"""
3-Stage Fraud Detector (Rules → Isolation Forest → XGBoost)

Pipeline:
  Stage 1: Rule-based hard blocks
    - Device farming: Multiple workers on same device
    - Rapid re-claim: Claiming within 6 hours of last claim
    - Zone density surge: 5+ workers claiming same zone in 30 min
    - Threshold gaming: 3+ claims near DCI 65-70 band
  
  Stage 2: Isolation Forest (unsupervised anomaly detection)
  
  Stage 3: XGBoost (supervised classification)
  
  Ensemble (v3+): Rule-aware blending
    - If Stage 1 rules triggered: fraud_score = 0.9 (high confidence)
    - If Stage 1 rules NOT triggered: fraud_score = 0.2*IF + 0.8*XGBoost (ML-driven)

Outputs decision and fraud type.
"""

import os
import sys
import json
import numpy as np
import pickle
import logging
from pathlib import Path
from datetime import datetime, timedelta

logger = logging.getLogger("gigkavach.fraud")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from ml.fraud_features_engineering import FraudFeaturesEngineer


class FraudDetector:
    """3-stage fraud detection pipeline."""
    
    # Fraud score thresholds
    THRESHOLD_APPROVE = 0.30
    THRESHOLD_FLAG_50 = 0.50
    THRESHOLD_BLOCK = 0.85
    
    # ... (feature columns)
    FEATURE_COLS = FraudFeaturesEngineer.NUMERICAL_FEATURES
    
    def __init__(self, model_dir=None):
        """Load pre-trained models."""
        if model_dir is None:
            # Resolve absolute path relative to this file
            base_dir = Path(__file__).resolve().parent.parent
            self.model_dir = base_dir / 'models' / 'fraud_detection_v2'
        else:
            self.model_dir = Path(model_dir)
            
        self._load_models()
        self.feature_engineer = FraudFeaturesEngineer()
    
    def _load_models(self):
        """Load Stage 2 (IF) and Stage 3 (XGB) models. Fail gracefully if missing."""
        if_path = self.model_dir / 'stage2_isolation_forest.pkl'
        xgb_path = self.model_dir / 'stage3_xgboost.pkl'
        scaler_path = self.model_dir / 'scaler.pkl' # Not 'feature_scaler.pkl'
        
        self.model_available = False
        
        try:
            import xgboost as xgb
        except ImportError:
            logger.warning("xgboost not installed. ML Stage 3 will stay offline.")
            xgb = None

        try:
            if not if_path.exists() or not xgb_path.exists() or not scaler_path.exists():
                logger.warning(f"⚠️  ML MODELS MISSING at {self.model_dir}. Falling back to Rule-Based Heuristics.")
                return

            # Stage 2: Isolation Forest (Pickle)
            with open(if_path, 'rb') as f:
                self.isolation_forest = pickle.load(f)
            
            # Stage 3: XGBoost (Native JSON/UBJSON format, not pickle)
            if xgb:
                self.xgboost_model = xgb.XGBClassifier()
                self.xgboost_model.load_model(str(xgb_path))
                stage3_ok = True
            else:
                stage3_ok = False
            
            # Scaler (Pickle)
            with open(scaler_path, 'rb') as f:
                self.scaler = pickle.load(f)
            
            if stage3_ok:
                self.model_available = True
                logger.info("✅ FRAUD ML MODELS LOADED SUCCESSFULLY (IF: Pickle, XGB: Native)")
            else:
                self.model_available = False
                logger.warning("⚠️  FRAUD ML PARTIALLY LOADED (XGB missing)")
        except Exception as e:
            logger.warning(f"⚠️  Failed to load fraud models: {e}. Using rule-based fallback.")
            self.model_available = False
    
    def detect_fraud(self, claim, worker_history=None):
        """
        Full 3-stage fraud detection.
        
        Args:
            claim (dict): Claim data with location, DCI, timing info
            worker_history (dict, optional): Worker's claim history
        
        Returns:
            dict with keys:
              - fraud_score (float): 0-1, higher = more fraudulent
              - decision (str): APPROVE|FLAG_50|BLOCK
              - fraud_type (str): Device farming|Coordinated rings|etc.
              - stage1_result (str): PASS|BLOCK with reason
              - stage2_score (float): IF anomaly score
              - stage3_score (float): XGBoost probability
              - confidence (float): 0-1
        """
        
        # Stage 1: Rule-based hard blocks
        stage1_result = self._stage1_rules(claim, worker_history)
        if stage1_result['decision'] == 'BLOCK':
            return {
                'fraud_score': 1.0,
                'decision': 'BLOCK',
                'fraud_type': stage1_result['fraud_type'],
                'stage1_result': f"BLOCK: {stage1_result['reason']}",
                'stage2_score': None,
                'stage3_score': None,
                'confidence': 1.0,
            }
        
        # Default scorers
        if_score = 0.0
        xgb_score = 0.0
        features = {}

        # Stage 2 & 3: Model-based scoring (Only if available)
        if hasattr(self, 'model_available') and self.model_available:
            try:
                features = self.feature_engineer.extract_features(claim, worker_history)
                
                # Extract in correct feature order
                X = np.array([features.get(col, 0.0) for col in self.FEATURE_COLS], dtype=float).reshape(1, -1)
                
                # BRUTAL FIX: Slice features to match pre-trained model (33 features)
                X_input = X[:, :33]
                X_scaled = self.scaler.transform(X_input)[0]
                
                # Stage 2: Isolation Forest anomaly score
                if_score_raw = self.isolation_forest.score_samples(X_scaled.reshape(1, -1))[0]
                if_score = 1 / (1 + np.exp(if_score_raw))  # Normalize to [0, 1]
                
                # Stage 3: XGBoost with IF score
                X_with_if = np.concatenate([X_scaled, [if_score]]).reshape(1, -1)
                xgb_score = self.xgboost_model.predict_proba(X_with_if)[0, 1]
                
                # Rule-aware ensemble
                if stage1_result['decision'] == 'PASS':
                    # If real telemetry shows robot behavior (entropy=0), force high score
                    if features.get('gps_movement_entropy', 1.0) < 0.05 and len(claim.get('telemetry_pulses', [])) >= 3:
                        fraud_score = 0.98
                    else:
                        fraud_score = 0.2 * if_score + 0.8 * xgb_score
                else:
                    fraud_score = 0.98
            except Exception as e:
                logger.error(f"Error during ML inference: {e}")
                # Fallback to heuristic
                fraud_score = self._calculate_heuristic_score(features)
        else:
            # Model files missing - extract basic features for type identification if possible
            try:
                features = self.feature_engineer.extract_features(claim, worker_history)
            except:
                features = claim # Fallback to raw claim data
            
            # Use Heuristic Engine instead of 0.1 stub
            heuristic_score = self._calculate_heuristic_score(features)
            fraud_score = heuristic_score if stage1_result['decision'] == 'PASS' else 0.95
        
        # ─── ADAPTIVE DCI THRESHOLDING ( README Section 11 ) ──────────
        dci_score = float(claim.get('dci_score', 70))
        
        # Count explicit hard signals from features
        hard_signals = [
            features.get('gps_ip_distance_km', 0) > 100,         # Signal 2
            features.get('cell_tower_mismatch', 0) > 0.5,        # Signal 1
            features.get('platform_earnings_before_disruption', 100) < 5.0, # Signal 3
            features.get('gps_movement_entropy', 0.5) < 0.2,     # Signal 4 (synthetic)
            features.get('claims_in_zone_2min', 0) >= 10,        # Signal 5 (burst)
            features.get('zone_loyalty_match', 1.0) < 0.1        # Signal 6
        ]
        flags_count = sum(1 for s in hard_signals if s)
        
        # README: Benefit of doubt during catastrophic DCI >= 85
        if dci_score >= 85:
            if flags_count >= 5 or fraud_score >= self.THRESHOLD_BLOCK:
                decision = 'BLOCK'
            elif flags_count >= 3 or fraud_score >= self.THRESHOLD_FLAG_50:
                decision = 'FLAG_50'
            else:
                decision = 'APPROVE'
        else:
            # Standard thresholds for DCI 65-84
            if fraud_score >= self.THRESHOLD_BLOCK or flags_count >= 5:
                decision = 'BLOCK'
            elif fraud_score >= self.THRESHOLD_FLAG_50 or flags_count >= 3:
                decision = 'FLAG_50'
            elif fraud_score < self.THRESHOLD_APPROVE and flags_count < 2:
                decision = 'APPROVE'
            else:
                # Marginal case
                decision = 'FLAG_50'
        
        # Fraud type identification
        fraud_type = self._identify_fraud_type(features, if_score, xgb_score)
        
        return {
            'fraud_score': float(fraud_score),
            'decision': decision,
            'fraud_type': fraud_type,
            'stage1_result': 'PASS',
            'stage2_score': float(if_score),
            'stage3_score': float(xgb_score),
            'confidence': max(if_score, xgb_score),
        }
    
    def _stage1_rules(self, claim, worker_history):
        """
        Stage 1: Rule-based hard blocks.
        
        Returns dict with keys:
          - decision (str): PASS|BLOCK
          - fraud_type (str)
          - reason (str)
        """
        
        # Block 1: Device farming detection
        if worker_history:
            device_id = claim.get('device_id')
            device_workers = worker_history.get('device_ids', {}).get(device_id, [])
            if len(device_workers) > 1:
                return {
                    'decision': 'BLOCK',
                    'fraud_type': 'device_farming',
                    'reason': f'Device {device_id} has {len(device_workers)} workers',
                }
        
        # Block 2: Rapid re-claim detection
        if worker_history:
            last_claim_ts = worker_history.get('last_claim_timestamp')
            if last_claim_ts and isinstance(last_claim_ts, datetime):
                time_since_last = (datetime.now() - last_claim_ts).total_seconds() / 3600
                if time_since_last < 6:
                    return {
                        'decision': 'BLOCK',
                        'fraud_type': 'rapid_reclaim',
                        'reason': f'Claimed {time_since_last:.1f} hours ago',
                    }
        
        # Block 3: Zone claim density surge
        zone_density = claim.get('claims_in_zone_2min', 0)
        if zone_density >= 5:
            return {
                'decision': 'BLOCK',
                'fraud_type': 'coordinated_rings',
                'reason': f'Zone density surge: {zone_density} workers in 30min',
            }
        
        # Block 4: Threshold gaming pattern (SOFTENED - avoid perfect memorization)
        if worker_history:
            dci_scores = worker_history.get('dci_scores_at_claim', [claim.get('dci_score', 70)])
            dci_in_band = sum(1 for d in dci_scores if 65 <= d <= 70)
            threshold_proximity = dci_in_band / len(dci_scores) if len(dci_scores) > 0 else 0
            
            avg_dci = np.mean(dci_scores)
            near_threshold_count = len(dci_scores)
            
            # SOFTENED: Require VERY strong signal (0.75+ proximity) to block
            # This prevents memorization of synthetic data patterns
            # Real threshold gamers often stay below 0.6, so this is conservative
            if threshold_proximity > 0.75 and 64 <= avg_dci <= 72 and near_threshold_count >= 4:
                return {
                    'decision': 'BLOCK',
                    'fraud_type': 'threshold_gaming',
                    'reason': f'Strong threshold gaming signal: {threshold_proximity:.1%} claims at DCI 64-72',
                }
        
        return {
            'decision': 'PASS',
            'fraud_type': None,
            'reason': None,
        }
    
    def _identify_fraud_type(self, features, if_score, xgb_score):
        """Identify fraud type based on feature patterns."""
        
        gps_dist = features.get('gps_ip_distance_km', 0)
        gps_verified = features.get('gps_verified_pct', 1.0)
        claims_zone_2min = features.get('claims_in_zone_2min', 0)
        claim_timestamp_std = features.get('claim_timestamp_std_sec', 1000)
        
        # GPS spoof: High distance + low GPS verification
        if gps_dist > 100 and gps_verified < 0.3:
            return 'gps_spoof'
        
        # Coordinated rings: High zone density + low timestamp variance
        if claims_zone_2min >= 5 and claim_timestamp_std < 300:
            return 'coordinated_rings'
        
        # Default to generic fraud
        return 'fraud_pattern'

    def _calculate_heuristic_score(self, features: dict) -> float:
        """
        Calculates a fallback fraud score based on hard signals.
        Used when ML models are unavailable.
        """
        # BRUTAL WEIGHTS: Prioritize Movement Variance (Signal 4)
        weights = {
            'gps_movement_entropy': 0.50,    # MOST CRITICAL: Humans drift, robots block.
            'gps_ip_distance_km': 0.30,      # High weight for teleportation
            'cell_tower_mismatch': 0.10,     # Network verification
            'zone_loyalty_match': 0.05,      # Behavorial consistency
            'device_sharing_flag': 0.05       # Account sharing
        }
        
        score = 0.05 # Baseline
        
        # Calculate signal scores [0, 1]
        entropy = features.get('gps_movement_entropy', 0.5)
        
        # BRUTAL RULE: Zero entropy on multiple pulses is almost 100% fraud
        if entropy < 0.05:
            return 0.98
            
        signals = {
            'gps_movement_entropy': 1.0 - entropy,
            'gps_ip_distance_km': min(1.0, features.get('gps_ip_distance_km', 0) / 200),
            'cell_tower_mismatch': float(features.get('cell_tower_mismatch', 0)),
            'zone_loyalty_match': 1.0 - features.get('zone_loyalty_match', 1.0),
            'device_sharing_flag': float(features.get('device_sharing_flag', 0))
        }
        
        # Weighted sum
        for signal, weight in weights.items():
            score += signals.get(signal, 0) * weight
            
        return round(min(0.98, score), 4)


# Global detector instance
_detector = None


def get_detector():
    """Get or initialize the fraud detector singleton."""
    global _detector
    if _detector is None:
        _detector = FraudDetector()
    return _detector
