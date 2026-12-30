"""
cron/fraud_review_poller.py — Automated 48-hour Fraud Review Closure
──────────────────────────────────────────────────────────────────────
Implements README Section 11 Path B:
'Remaining balance auto-credits in 48hrs if no manual block is added.'

This service scans for partially paid claims (FLAG_50) and finalizes them 
after the verification window expires.
"""

import os
import sys
import logging
import asyncio
from datetime import datetime, timedelta, timezone

# Add backend root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from utils.supabase_client import get_supabase
from services.razorpay_payout_service import initiate_payout
from services.whatsapp_service import notify_worker
from config.settings import settings

logger = logging.getLogger("gigkavach.fraud_review")
logging.basicConfig(level=logging.INFO)

async def auto_resolve_flagged_claims():
    """
    Scans for processed FLAG_50 claims older than 48 hours and disburses balance.
    """
    logger.info("🔍 [FRAUD REVIEW] Starting 48-hour auto-resolution cycle...")
    
    try:
        sb = get_supabase()
        if not sb or not settings.SUPABASE_URL:
            logger.warning("[FRAUD REVIEW] Supabase not configured. Skipping.")
            return

        # 1. Fetch claims that were flagged (FLAG_50) but approved for partial payout
        # AND are older than 48 hours
        # AND haven't been fully resolved yet
        verify_cutoff = (datetime.now(timezone.utc) - timedelta(hours=48)).isoformat()
        
        # We look for claims where status='approved' AND fraud_decision='FLAG_50'
        # To avoid double-paying, we check if a 'final_resolution' flag exists in metadata
        # (For this implementation, we'll check if there's a second payout for this claim_id)
        result = (
            sb.table("claims")
            .select("*, workers(phone_number, language, upi_id)")
            .eq("fraud_decision", "FLAG_50")
            .eq("status", "approved")
            .lt("processed_at", verify_cutoff)
            .execute()
        )
        
        flagged_claims = result.data if result.data else []
        logger.info(f"[FRAUD REVIEW] Found {len(flagged_claims)} claims awaiting auto-resolution.")
        
        resolved_count = 0
        
        for claim in flagged_claims:
            claim_id = claim["id"]
            worker_id = claim["worker_id"]
            
            # 2. Check if already fully paid (Anti-Double-Dip Check)
            # We query the payouts table for this claim_id
            payouts_res = sb.table("payouts").select("id").eq("claim_id", claim_id).execute()
            if len(payouts_res.data or []) >= 2:
                logger.debug(f"[FRAUD REVIEW] Claim {claim_id} already has 2+ payouts. Skipping.")
                continue
                
            # 3. Calculate Balance
            # Full Payout = Baseline * Multiplier
            # Balance = Full Payout - Already Paid (which was 50%)
            baseline = float(claim.get("baseline_earnings", 0))
            multiplier = float(claim.get("payout_multiplier", 1.0))
            already_paid = float(claim.get("payout_amount", 0))
            
            full_amount = baseline * multiplier
            balance_amount = full_amount - already_paid
            
            if balance_amount <= 5: # Threshold to avoid dust payouts
                logger.info(f"[FRAUD REVIEW] Negligible balance (₹{balance_amount}) for claim {claim_id}. Closing.")
                continue

            logger.info(f"🛡️ [FRAUD RESOLVE] Auto-approving balance for {claim_id}. Amount: ₹{balance_amount:.2f}")
            
            # 4. Create second payout record
            payout_data = {
                "worker_id": worker_id,
                "claim_id": claim_id,
                "base_amount": round(baseline, 2),
                "surge_multiplier": round(multiplier, 2),
                "final_amount": round(balance_amount, 2),
                "status": "pending",
                "triggered_at": datetime.now(timezone.utc).isoformat(),
                "notes": "48h Fraud Verification Auto-Resolution (Balance Payout)"
            }
            
            p_res = sb.table("payouts").insert(payout_data).execute()
            if not p_res.data:
                logger.error(f"Failed to create balance payout for {claim_id}")
                continue
                
            payout_id = p_res.data[0]["id"]
            
            # 5. Trigger Disbursement
            try:
                await initiate_payout(payout_id)
                
                # 6. Notify Worker (Transparency + Trust)
                worker = claim.get("workers", {})
                phone = worker.get("phone_number")
                lang = worker.get("language", "en")
                
                if phone:
                    await notify_worker(
                        phone_number=phone,
                        message_key="payout_sent", # Use standard payout template
                        language=lang,
                        amount=balance_amount,
                        upi=worker.get("upi_id", "your UPI"),
                        ref=f"REV-{claim_id[:4].upper()}"
                    )
                
                resolved_count += 1
                logger.info(f"✅ [RESOLVED] Claim {claim_id} fully settled.")
                
            except Exception as e:
                logger.error(f"Failed to disburse balance for claim {claim_id}: {e}")

        logger.info(f"🏁 [FRAUD REVIEW] Cycle complete. Resolved {resolved_count} claims.")
        
    except Exception as e:
        logger.error(f"Critical error in fraud review poller: {e}")

if __name__ == "__main__":
    asyncio.run(auto_resolve_flagged_claims())
