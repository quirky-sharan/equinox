"""Real nearby hospitals, clinics and pharmacies, from Geoapify (OpenStreetMap data)."""
from functools import lru_cache
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import User
from ..security import consented_user, rate_limit

router = APIRouter(prefix="/care", tags=["care"])
_CATEGORIES = {
    "hospital": "healthcare.hospital",
    "clinic": "healthcare.clinic_or_praxis",
    "pharmacy": "healthcare.pharmacy",
}


def _get(path: str, params: dict) -> dict:
    if not settings.GEOAPIFY_API_KEY:
        raise HTTPException(503, "The care finder isn't set up yet.")
    try:
        response = httpx.get(f"https://api.geoapify.com{path}", timeout=12,
                             params={**params, "apiKey": settings.GEOAPIFY_API_KEY})
        response.raise_for_status()
        return response.json()
    except httpx.HTTPError:
        raise HTTPException(503, "We couldn't load nearby places. Please try again.")


@lru_cache(maxsize=256)
def _places(kind: str, lat: float, lng: float, radius: int) -> list[dict]:
    data = _get("/v2/places", {
        "categories": _CATEGORIES[kind], "filter": f"circle:{lng},{lat},{radius}",
        "bias": f"proximity:{lng},{lat}", "limit": 30,
    })
    places = []
    for feature in data.get("features", []):
        p = feature["properties"]
        if not p.get("name"):
            continue
        raw = (p.get("datasource") or {}).get("raw") or {}
        phone = (p.get("contact") or {}).get("phone") or raw.get("phone") or raw.get("contact:phone")
        places.append({
            "id": p["place_id"], "name": p["name"], "lat": p["lat"], "lng": p["lon"],
            "address": p.get("address_line2") or p.get("formatted", ""), "distance_m": p.get("distance"),
            "phone": str(phone).split(";")[0].strip() if phone else None,
            "website": p.get("website"), "hours": p.get("opening_hours"),
            "emergency": raw.get("emergency") == "yes",
        })
    return places


@router.get("/nearby")
def nearby(kind: Literal["hospital", "clinic", "pharmacy"] = "hospital",
           lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180),
           user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"care:{user.id}", 30, 60)
    # About 100 m precision: enough to find care, less revealing, and lets the cache help.
    lat, lng = round(lat, 3), round(lng, 3)
    return _places(kind, lat, lng, 5000) or _places(kind, lat, lng, 25000)


@router.get("/search")
def search(q: str = Query(min_length=2, max_length=100),
           user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """Look up a town or address, for people who prefer not to share their location."""
    rate_limit(db, f"care:{user.id}", 30, 60)
    data = _get("/v1/geocode/search", {"text": q, "limit": 5, "format": "json"})
    return [{"label": r["formatted"], "lat": r["lat"], "lng": r["lon"]} for r in data.get("results", [])]
