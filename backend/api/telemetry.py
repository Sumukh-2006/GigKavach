"""
api/telemetry.py — Passive Behavioral Telemetry
───────────────────────────────────────────────
Captures GPS and IP-based signals from the PWA/Browser entry point.
Used to fulfill Signal 1 (Cell Tower vs GPS) and Signal 4 (Movement Entropy).
"""

import logging
from fastapi import APIRouter, Request, BackgroundTasks
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from utils.supabase_client import get_supabase

router = APIRouter(tags=["Telemetry"])
logger = logging.getLogger("gigkavach.telemetry")

class LocationTelemetry(BaseModel):
    worker_id: str
    latitude: float
    longitude: float
    accuracy: Optional[float] = None
    ip_address: Optional[str] = None
    device_id: Optional[str] = None
    user_agent: Optional[str] = None

@router.post("/telemetry/location")
async def log_location_telemetry(
    data: LocationTelemetry,
    request: Request,
    background_tasks: BackgroundTasks
):
    """
    Receives passive location updates from the worker's mobile browser.
    """
    client_ip = request.client.host
    user_agent = request.headers.get("user-agent", "")
    
    logger.info(f"📍 [TELEMETRY] Location pulse from worker {data.worker_id}: {data.latitude}, {data.longitude}")
    
    # Process in background to keep frontend snappy
    background_tasks.add_task(
        save_telemetry_to_db,
        data.worker_id,
        data.latitude,
        data.longitude,
        data.accuracy,
        data.ip_address or client_ip,
        user_agent
    )
    
    return {"status": "captured", "timestamp": datetime.utcnow().isoformat()}

def save_telemetry_to_db(wid, lat, lon, acc, ip, ua):
    """
    Persists movement data to Supabase activity_log for entropy analysis.
    """
    try:
        sb = get_supabase()
        
        # We store this in activity_history or a dedicated telemetry table
        # For the demo, we update the worker's last_seen_at and log to activity_log
        
        sb.table("workers").update({
            "last_seen_at": datetime.utcnow().isoformat()
        }).eq("id", wid).execute()
        
        # Log entry for entropy/path analysis (Section 11 Signal 4)
        log_entry = {
            "worker_id": wid,
            "description": f"Location Pulse: {lat}, {lon} (IP: {ip})",
            "date": datetime.utcnow().isoformat()
        }
        sb.table("activities").insert(log_entry).execute()
        
    except Exception as e:
        logger.error(f"Failed to save telemetry: {e}")
