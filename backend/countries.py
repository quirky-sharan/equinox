"""Emergency and crisis numbers by country (ISO 3166 alpha-2).

The numbers live in help_lines.json, which the website also bundles (frontend/src/lib/help.js), so the emergency page can
show the right one at once instead of waiting for a request.
"""
import json
from pathlib import Path

_DATA = json.loads(Path(__file__).with_name("help_lines.json").read_text(encoding="utf-8"))
_EMERGENCY, _CRISIS = _DATA["emergency"], _DATA["crisis"]
# EU/EEA, UK and Switzerland: health data needs an explicit opt-in.
OPT_IN_REGION = set(_DATA["eu"])


def is_opt_in_region(country: str | None) -> bool:
    return country in OPT_IN_REGION


def help_lines(country: str | None) -> dict:
    """112 reaches emergency services from mobiles in most countries, so it is the fallback. Keep in step with help.js."""
    name, number = _CRISIS.get(country, (None, None))
    return {
        "emergency": _EMERGENCY.get(country, "112"),
        "emergency_known": country in _EMERGENCY or country in OPT_IN_REGION,
        "crisis_name": name,
        "crisis_number": number,
        "crisis_directory": "https://findahelpline.com",
    }
