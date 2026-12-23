"""Emergency and crisis numbers by country (ISO 3166 alpha-2)."""

# EU/EEA, UK and Switzerland: health data needs an explicit opt-in.
OPT_IN_REGION = set(
    "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split()
)

_EMERGENCY = {
    "IN": "112", "US": "911", "CA": "911", "MX": "911", "GB": "999", "AU": "000", "NZ": "111",
    "JP": "119", "KR": "119", "CN": "120", "SG": "995", "MY": "999", "HK": "999", "TH": "1669", "ID": "119",
    "PH": "911", "VN": "115", "PK": "1122", "BD": "999", "LK": "1990", "NP": "102", "AE": "998", "SA": "997",
    "QA": "999", "KW": "112", "OM": "9999", "BH": "999", "IL": "101", "TR": "112", "EG": "123", "ZA": "10177",
    "NG": "112", "KE": "999", "GH": "112", "BR": "192", "AR": "107", "CL": "131", "CO": "123", "PE": "106",
    "RU": "103", "UA": "103", "CH": "144", "NO": "113",
}

_CRISIS = {
    "IN": ("Tele-MANAS", "14416"),
    "US": ("988 Suicide & Crisis Lifeline", "988"),
    "CA": ("9-8-8 Suicide Crisis Helpline", "988"),
    "GB": ("Samaritans", "116123"),
    "IE": ("Samaritans", "116123"),
    "AU": ("Lifeline", "131114"),
    "NZ": ("1737, need to talk?", "1737"),
}


def is_opt_in_region(country: str | None) -> bool:
    return country in OPT_IN_REGION


def help_lines(country: str | None) -> dict:
    """112 reaches emergency services from mobiles in most countries, so it is the fallback."""
    name, number = _CRISIS.get(country, (None, None))
    return {
        "emergency": _EMERGENCY.get(country, "112"),
        "emergency_known": country in _EMERGENCY or country in OPT_IN_REGION,
        "crisis_name": name,
        "crisis_number": number,
        "crisis_directory": "https://findahelpline.com",
    }
