"""Short-lived, consented live delivery positions. Separate from order records."""
from __future__ import annotations
from math import radians, sin, cos, asin, sqrt, isfinite
from secrets import token_urlsafe
from time import time
from threading import Event, Thread
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from api.security import get_current_user, require_roles
from database.database import get_db
from database.mysql_store import connection

router = APIRouter(prefix="/api/delivery-tracking", tags=["delivery-tracking"])
DRIVER = require_roles("delivery", "delivery staff", "driver")
ACTIVE = {"out for delivery", "delivering", "arrived"}
TERMINAL = {"cancelled", "delivered", "completed", "delivery failed"}
TTL_SECONDS = 90
cleanup_stop = Event()

class Position(BaseModel):
    session_id: str = Field(min_length=20, max_length=100)
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    accuracy: float = Field(ge=0, le=100000, allow_inf_nan=False)

class Session(BaseModel):
    session_id: str = Field(min_length=20, max_length=100)

def driver_id(order: dict[str, Any]) -> str:
    return str(order.get("driver_id") or order.get("delivery_driver_id") or "")

def status(order: dict[str, Any]) -> str:
    return str(order.get("status") or "").strip().lower()

def is_delivery(order: dict[str, Any]) -> bool:
    return str(order.get("order_type") or "").strip().lower() == "delivery"

def get_order(order_id: str) -> dict[str, Any]:
    order = get_db().orders.find_one({"_id": order_id})
    if not order or not is_delivery(order):
        raise HTTPException(status_code=404, detail="Delivery order not found")
    return order

def assigned_driver(order_id: str, user: dict[str, Any]) -> tuple[str, dict]:
    order = get_order(order_id)
    uid = str(user.get("_id") or "")
    if not uid or driver_id(order) != uid:
        raise HTTPException(status_code=403, detail="You are not the assigned delivery driver")
    if status(order) not in ACTIVE:
        raise HTTPException(status_code=409, detail="Location can be shared only while delivering")
    return uid, order

def customer_destination(order: dict[str, Any]) -> dict | None:
    try:
        lat, lng = float(order["delivery_latitude"]), float(order["delivery_longitude"])
        if not isfinite(lat) or not isfinite(lng) or not (-90 <= lat <= 90 and -180 <= lng <= 180):
            return None
        return {"latitude": lat, "longitude": lng}
    except (KeyError, TypeError, ValueError):
        return None

def distance_m(a: dict, b: dict) -> float:
    lat1, lat2 = radians(a["latitude"]), radians(b["latitude"])
    dlat, dlng = lat2-lat1, radians(b["longitude"]-a["longitude"])
    h = sin(dlat/2)**2 + cos(lat1)*cos(lat2)*sin(dlng/2)**2
    return 6371000 * 2 * asin(sqrt(min(1, max(0, h))))

def no_cache(response: Response):
    response.headers["Cache-Control"] = "private, no-store, max-age=0"

def purge_expired() -> None:
    with connection(write=True) as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM delivery_live_locations WHERE expires_epoch <= %s", (int(time()),))

def cleanup_loop() -> None:
    while not cleanup_stop.is_set():
        try:
            purge_expired()
        except Exception:
            # Startup/migration or a temporary database outage must not block the store.
            pass
        cleanup_stop.wait(60)

def start_cleanup() -> None:
    cleanup_stop.clear()
    Thread(target=cleanup_loop, daemon=True, name="delivery-location-expiry").start()

def stop_cleanup() -> None:
    cleanup_stop.set()

@router.post("/{order_id}/start")
def start_sharing(order_id: str, response: Response, user: dict = Depends(DRIVER)):
    no_cache(response)
    uid, _ = assigned_driver(order_id, user)
    session = token_urlsafe(32)
    now = int(time())
    # One row per driver: starting another delivery revokes the previous session atomically.
    with connection(write=True) as conn, conn.cursor() as cur:
        cur.execute("""INSERT INTO delivery_live_locations
          (_id, order_id, session_id, latitude, longitude, accuracy, updated_epoch, expires_epoch, extra, present)
          VALUES (%s,%s,%s,NULL,NULL,NULL,0,%s,'{}','[]')
          ON DUPLICATE KEY UPDATE order_id=VALUES(order_id), session_id=VALUES(session_id),
          latitude=NULL, longitude=NULL, accuracy=NULL, updated_epoch=0, expires_epoch=VALUES(expires_epoch)""",
          (uid, order_id, session, now+TTL_SECONDS))
    return {"success": True, "session_id": session, "expires_in": TTL_SECONDS}

@router.put("/{order_id}/position")
def update_position(order_id: str, payload: Position, response: Response, user: dict = Depends(DRIVER)):
    no_cache(response)
    uid, _ = assigned_driver(order_id, user)
    now = int(time())
    # Conditional SQL prevents stale/in-flight updates or an old tab resurrecting a stopped session.
    with connection(write=True) as conn, conn.cursor() as cur:
        cur.execute("""UPDATE delivery_live_locations
          SET latitude=%s, longitude=%s, accuracy=%s, updated_epoch=%s, expires_epoch=%s
          WHERE _id=%s AND order_id=%s AND session_id=%s AND expires_epoch>%s AND updated_epoch<=%s""",
          (round(payload.latitude,6), round(payload.longitude,6), round(payload.accuracy,1),
           now, now+TTL_SECONDS, uid, order_id, payload.session_id, now, now-5))
        if cur.rowcount != 1:
            cur.execute("SELECT expires_epoch FROM delivery_live_locations WHERE _id=%s AND order_id=%s AND session_id=%s", (uid,order_id,payload.session_id))
            row=cur.fetchone()
            if row and int(row["expires_epoch"])>now:
                raise HTTPException(status_code=429, detail="Position update too frequent")
            raise HTTPException(status_code=409, detail="Location sharing session expired or stopped")
    return {"success": True, "updated_at": now, "expires_in": TTL_SECONDS}

@router.post("/{order_id}/stop")
def stop_sharing(order_id: str, payload: Session, response: Response, user: dict = Depends(DRIVER)):
    no_cache(response)
    # Stop is always allowed for a driver's own exact session, even if the order just finished.
    uid = str(user.get("_id") or "")
    with connection(write=True) as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM delivery_live_locations WHERE _id=%s AND order_id=%s AND session_id=%s", (uid,order_id,payload.session_id))
    return {"success": True}

@router.get("/{order_id}")
def read_tracking(order_id: str, response: Response, user: dict = Depends(get_current_user)):
    no_cache(response)
    order = get_order(order_id)
    uid = str(user.get("_id") or "")
    if not uid or str(order.get("user_id") or "") != uid:
        raise HTTPException(status_code=403, detail="Only the order owner may view live tracking")
    s=status(order)
    target = customer_destination(order)
    result = {"success": True, "status": order.get("status"), "state": "waiting",
              "destination": target, "driver": None, "distance_m": None, "nearby": False}
    if s in TERMINAL:
        result["state"]="finished"
        return result
    did=driver_id(order)
    if not did or s not in ACTIVE:
        return result
    now=int(time())
    with connection() as conn, conn.cursor() as cur:
        cur.execute("""SELECT latitude, longitude, accuracy, updated_epoch FROM delivery_live_locations
            WHERE _id=%s AND order_id=%s AND expires_epoch>%s AND updated_epoch>0""", (did,order_id,now))
        row=cur.fetchone()
    if not row or row["latitude"] is None or row["longitude"] is None:
        result["state"]="awaiting_gps"
        return result
    loc={"latitude":float(row["latitude"]),"longitude":float(row["longitude"]),"accuracy":float(row["accuracy"] or 0),
         "updated_at":int(row["updated_epoch"]),"age_seconds":max(0,now-int(row["updated_epoch"]))}
    result.update({"state":"live","driver":loc})
    if target:
        dist=distance_m(loc,target)
        result["distance_m"]=round(dist)
        result["nearby"]=dist <= 300 and loc["accuracy"] <= 100
    return result
