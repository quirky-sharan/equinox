"""Real nearby hospitals, doctors, clinics, labs and pharmacies, from Geoapify (OpenStreetMap data)."""
import math
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..ai import labtests, specialties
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


# Places the map calls hospitals that no one should be sent to when they need one.
_NOT_A_HOSPITAL = re.compile(
    r"clinic|dispensar|dent(al|ist)|\beye\b|netralaya|optic|\bskin\b|derma|hair|cosmet|physio|homoeo|homeo|ayur|unani|"
    r"laborator|patholog|diagnos|\blab\b|imaging|pharmac|medical store|chemist|\bvet|veterin|animal|\bpet\b|polyclinic|"
    r"sub[- ]?cent(re|er)|\bphc\b|blood bank|nursing college|\bspa\b|\bdr\b", re.I)
_IS_A_HOSPITAL = re.compile(r"hospital|medical (college|cent(re|er))|infirmary|h[oô]pital|ospedale|krankenhaus|klinikum|"
                            r"trauma|emergency|institute of", re.I)
# Hospitals for one thing only. Listed after the general ones: they turn away most people who arrive unwell.
_ONE_THING = re.compile(r"\be\.?\s?n\.?\s?t\b|child|p(a)?ediatric|matern|gyna?ec|women|fertil|\bivf\b|ortho|spine|joint|bone|plastic|"
                        r"burn|uro|kidney|arthros|skin|cosmet|psych|mental|rehab|cancer|surgery cent", re.I)
_ALTERNATIVE = re.compile(r"unani|homoeo|homeo|ayur|herbal|dispensar|naturopath|physio|\bvet|veterin|animal|\bpet\b|bus stand", re.I)
_BIG = re.compile(r"multi|super ?special|medical college|civil|general|municipal|trust|institute|university|apollo|fortis|max\b", re.I)
_LAB = re.compile(r"\blabs?\b|laborator|patholog|diagnos|imaging|x-?ray|scan|thyrocare|quest|labcorp", re.I)
_FILLER = re.compile(r"\b(the|and|of|pvt|private|ltd|limited|trust|dr|multi ?special(i)?ty|super ?special(i)?ty|hospitals?|"
                     r"clinics?|medical|cent(re|er)|health ?care)\b|[^\w\s]", re.I)


def _key(name: str) -> frozenset[str]:
    """What is left of a name once the common words are gone, so "The Apollo Hospital" equals "Apollo Hospitals"."""
    return frozenset(_FILLER.sub(" ", name).lower().split()) or frozenset(name.lower().split())


def _metres(a: dict, b: dict) -> float:
    x = math.radians(b["lng"] - a["lng"]) * math.cos(math.radians((a["lat"] + b["lat"]) / 2))
    return math.hypot(x, math.radians(b["lat"] - a["lat"])) * 6371000


def without_repeats(places: list[dict]) -> list[dict]:
    """The map often has one hospital several times: its building, its gate, its emergency entrance. Keep one, with the
    phone, website and hours any of them had."""
    kept: list[dict] = []
    for place in places:
        words = _key(place["name"])
        twin = next((k for k in kept if (
            (_metres(k, place) < 400 and (words <= _key(k["name"]) or _key(k["name"]) <= words))
            or (k["phone"] and k["phone"] == place["phone"] and _metres(k, place) < 1000))), None)
        if twin:
            for field in ("phone", "website", "hours"):
                twin[field] = twin[field] or place[field]
            twin["emergency"] = twin["emergency"] or place["emergency"]
        else:
            kept.append(dict(place))
    return kept


def only_hospitals(places: list[dict]) -> list[dict]:
    """Real hospitals. If the map knows nothing better nearby, whatever it calls a hospital is still worth showing."""
    real = [p for p in places if p["emergency"] or _IS_A_HOSPITAL.search(p["name"]) and not re.search(
        r"dent(al|ist)|\beye\b|netralaya|\bvet|veterin|animal|\bpet\b|\bskin\b|homoeo|homeo|ayur", p["name"], re.I)
        or not _NOT_A_HOSPITAL.search(p["name"]) and (p["phone"] or p["website"])]  # an unlikely name needs some proof
    return sorted(real or places, key=lambda p: bool(_ONE_THING.search(p["name"])) and not p["emergency"])


@lru_cache(maxsize=256)
def _places(categories: str, lat: float, lng: float, radius: int) -> list[dict]:
    data = _get("/v2/places", {
        "categories": categories, "filter": f"circle:{lng},{lat},{radius}",
        "bias": f"proximity:{lng},{lat}", "limit": 60,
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
            "website": p.get("website"), "hours": p.get("opening_hours"), "city": p.get("city") or "",
            "emergency": raw.get("emergency") == "yes",
        })
    return without_repeats(places)


def _near(categories: str, lat: float, lng: float) -> list[dict]:
    # Copies: the cached entries must never be changed.
    return [dict(p) for p in _places(categories, lat, lng, 5000) or _places(categories, lat, lng, 25000)]


def _doctors(specialty: str, lat: float, lng: float) -> list[dict]:
    """Doctors of one kind first, then general clinics and hospitals, which have or know the right doctor."""
    category = specialties.category(specialty)
    everywhere = f"{_CATEGORIES['clinic']},{_CATEGORIES['hospital']}"
    with ThreadPoolExecutor(2) as pool:
        general = pool.submit(_near, everywhere, lat, lng)
        special = pool.submit(_near, category, lat, lng) if category else None
        # The map can be very slow for one rare kind of doctor. Half a list beats an error message.
        found = []
        for search_ in filter(None, (special, general)):
            try:
                found.append(search_.result())
            except HTTPException:
                found.append(None)
    others = found[-1]
    exact = found[0] if special else []
    if others is None and not exact:
        raise HTTPException(503, "We couldn't load nearby places. Please try again.")
    exact, others = exact or [], others or []
    known = {p["id"] for p in exact}
    for place in others:
        place["match"] = specialties.fits(specialty, place["name"])
    others = [p for p in others if p["id"] not in known]
    for place in exact:
        place["match"] = True
    # Another specialist's clinic is no use: someone with a rash should not be sent to a dentist.
    wrong = [s["key"] for s in specialties.everyone() if s["key"] not in (specialty, "general", "infectious", "surgery")]
    others = [p for p in others if not _ALTERNATIVE.search(p["name"]) and (p["match"] or not (
        _LAB.search(p["name"]) or _ONE_THING.search(p["name"])
        or any(specialties.fits(k, p["name"]) for k in wrong)))]
    # Among the rest, large hospitals first: they are the likeliest to have the right doctor.
    return without_repeats(sorted([*exact, *others], key=lambda p: (
        not p["match"], specialty != "general" and not _BIG.search(p["name"]), not p["phone"], p["distance_m"] or 0)))


@router.get("/nearby")
def nearby(kind: Literal["hospital", "doctor", "clinic", "lab", "pharmacy"] = "hospital",
           lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180),
           specialty: specialties.Specialty = "general",
           user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"care:{user.id}", 30, 60)
    # Geoapify's free plan has 3,000 credits a day for everyone.
    rate_limit(db, f"care-day:{user.id}", 150, 86400, "You've reached today's limit for searches. Please try again tomorrow.")
    # About 100 m precision: enough to find care, less revealing, and lets the cache help.
    lat, lng = round(lat, 3), round(lng, 3)
    if kind == "doctor":
        return _doctors(specialty, lat, lng)[:30]
    if kind == "hospital":
        return only_hospitals(_near(_CATEGORIES["hospital"], lat, lng))[:30]
    if kind == "lab":
        # The map has no category for labs: they sit among the clinics, and are found by name.
        everything = f"{_CATEGORIES['clinic']},{_CATEGORIES['clinic']}.radiology,{_CATEGORIES['hospital']}"
        return [p for p in _near(everything, lat, lng) if _LAB.search(p["name"])][:30]
    return _near(_CATEGORIES[kind], lat, lng)[:30]


@router.get("/options")
def options(city: str = Query("", max_length=80), specialty: specialties.Specialty = "general",
            user: User = Depends(consented_user)):
    """Kinds of doctor to choose from, and where to book one online in the person's country."""
    return {"specialties": specialties.everyone(), "booking": specialties.booking(specialty, user.country, city),
            "labs": labtests.places(user.country)}


@router.get("/search")
def search(q: str = Query(min_length=2, max_length=100),
           user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """Look up a town or address, for people who prefer not to share their location."""
    rate_limit(db, f"care:{user.id}", 30, 60)
    data = _get("/v1/geocode/search", {"text": q, "limit": 5, "format": "json"})
    return [{"label": r["formatted"], "lat": r["lat"], "lng": r["lon"], "city": r.get("city") or ""}
            for r in data.get("results", [])]
