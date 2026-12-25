"""Clinical checklists per complaint: what a careful family doctor asks, the warning signs, and what is common.

Written for Pulse in its own words from widely taught primary-care practice (red-flag screening, "common things are
common"). They steer the interview towards the questions that matter and keep the summary realistic. They are
instructions for the model and are never shown to people as advice.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).parent / "knowledge" / "guides.json"

# Countries where dengue, malaria, typhoid, rabies and similar infections are common enough to ask about.
TROPICAL = set(
    "IN PK BD NP LK BT MV MM TH LA KH VN MY SG ID PH TL PG "
    "NG GH KE TZ UG ET RW BI SS SD SO CD CG CM CI SN ML NE BF GN SL LR TG BJ GA GQ CF TD AO ZM ZW MW MZ MG "
    "BR CO PE VE EC BO PY GY SR MX GT HN SV NI CR PA CU DO HT JM TT "
    "SA YE OM AE QA BH KW".split()
)


@lru_cache(maxsize=1)
def _guides() -> list[dict]:
    guides = json.loads(_FILE.read_text(encoding="utf-8"))
    for guide in guides:
        guide["_match"] = re.compile(r"\b(?:" + "|".join(guide["match"]) + ")", re.I)
    return guides


def pick(text: str, limit: int = 2) -> list[dict]:
    """The guides whose words appear most in what was said and in the model's clinical search terms."""
    scored = [(len(g["_match"].findall(text)), i, g) for i, g in enumerate(_guides())]
    return [g for hits, _, g in sorted(scored, key=lambda s: (-s[0], s[1])) if hits][:limit]


def for_conversation(text: str, user, *, full: bool = False) -> str:
    """The GUIDE block for a prompt. full adds what the summary needs: rarer causes and urgency."""
    chosen = pick(text)
    if not chosen:
        return ("GUIDE\nNo specific checklist yet. Ask where, since when, how it is changing, how bad, what comes with "
                "it, and what makes it better or worse.")
    tropical = (getattr(user, "country", None) or "") in TROPICAL
    parts = []
    for guide in chosen:
        lines = [f"## {guide['title']}",
                 "Ask about: " + "; ".join(guide["ask"]),
                 "Warning signs to check: " + "; ".join(guide["red_flags"]),
                 "Common causes: " + "; ".join(guide["common"])]
        if tropical and guide.get("tropical"):
            lines.append("Common where this person lives: " + "; ".join(guide["tropical"]))
        if full:
            lines.append("Less common but important: " + "; ".join(guide["serious"]))
            lines.append("Urgency guide: " + "; ".join(guide["urgency"]))
        parts.append("\n".join(lines))
    return "GUIDE (a checklist for you only: never quote it or name conditions from it during the interview)\n" + \
        "\n\n".join(parts)
