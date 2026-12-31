"""What a doctor's report must contain, and what is still missing from it.

While writing the summary the model says which basics the conversation covered and words a question for each gap, in the
person's language. This file has the final say: a basic that was neither covered nor asked about gets a standard question.
The report can only be made once every one of these is answered.
"""
import re

from . import redflags

# key: (what it means for the model, the standard question, quick answers)
BASICS: dict[str, tuple[str, str, list[str]]] = {
    "onset": ("when it started and how (suddenly or slowly)", "When did this start, and did it come on suddenly or slowly?", []),
    "place": ("where in the body, and whether it spreads", "Where exactly do you feel it, and does it spread anywhere?", []),
    "severity": ("how bad it is", "How bad is it at its worst, from 0 (nothing) to 10 (the worst you can imagine)?",
                 ["1 to 3", "4 to 6", "7 to 8", "9 to 10"]),
    "course": ("whether it is constant or comes and goes, and getting better or worse",
               "Is it there all the time or does it come and go, and is it getting better or worse?",
               ["All the time, getting worse", "All the time, about the same", "Comes and goes", "Getting better"]),
    "with_it": ("other symptoms that come with it, including fever", "What else have you noticed along with it, such as fever, "
                "tiredness, nausea or weight loss?", ["Nothing else"]),
    "triggers": ("what makes it better or worse", "Does anything make it better or worse, such as food, movement, rest or time of day?",
                 ["Nothing I've noticed"]),
    "tried": ("what they have taken or tried for it so far", "What have you taken or tried for it so far, and did it help?",
              ["Nothing so far"]),
    "before": ("whether it has happened before", "Have you had this before? If so, what was it and how was it treated?",
               ["No, this is the first time"]),
    "daily_life": ("how it affects sleep, work or eating", "How is it affecting your day, for example sleep, work or eating?",
                   ["Not much", "Some things are harder", "I can't do my usual things"]),
}
PREGNANCY = ("Could you be pregnant, and when did your last period start?", ["Not pregnant", "Could be", "I don't have periods"])
_PREGNANCY = {"key": "pregnancy", "question": PREGNANCY[0], "options": PREGNANCY[1]}
PROFILE = ["sex", "height_cm", "weight_kg", "blood_group", "allergies", "medications", "conditions", "family_history", "habits"]
_YES = re.compile(r"^\W*(yes|yeah|yep|yup|haan?|ha ji|ji ha+n?|si|sí|oui|ja|sim)\b", re.I)
MAX = 12


def topics_for_prompt() -> str:
    return "; ".join(f"{key} = {meaning}" for key, (meaning, *_) in BASICS.items())


def _could_be_pregnant(age: int | None, said: str) -> bool:
    return (age is None or age <= 55) and not re.search(r"pregnan|period|menopaus|lmp|garbh", said, re.I)


def ask_if_female(*, sex: str, age: int | None, said: str) -> bool:
    """Their sex isn't known yet. If the report form then says female, the pregnancy question still has to be asked."""
    return not sex and _could_be_pregnant(age, said)


def open_questions(covered: list[str], asked: list, *, sex: str = "", age: int | None = None, said: str = "") -> list[dict]:
    """The questions still to answer: the model's own wording first, a standard one for any basic it left out."""
    found: dict[str, dict] = {}
    signs = 0
    for item in asked:
        question = item.question.strip()[:300]
        if len(question) < 5:
            continue
        key = item.topic if item.topic in BASICS else f"sign_{signs + 1}"
        if key.startswith("sign_"):
            signs += 1
            if signs > 3:
                continue
        found.setdefault(key, {"key": key, "question": question,
                               "options": [o.strip()[:1].upper() + o.strip()[1:80] for o in item.options if o.strip()][:4]})
    for key, (_, question, options) in BASICS.items():
        if key not in covered and key not in found:
            found[key] = {"key": key, "question": question, "options": options}
    if sex == "female" and _could_be_pregnant(age, said):
        found["pregnancy"] = _PREGNANCY
    order = [*BASICS, "pregnancy"]
    return sorted(found.values(), key=lambda q: order.index(q["key"]) if q["key"] in order else 99)[:MAX]


def for_result(result: dict) -> list[dict]:
    """Checks finished before this existed get the standard questions."""
    if "open_questions" in result:
        return result["open_questions"]
    return [{"key": key, "question": question, "options": options} for key, (_, question, options) in BASICS.items()]


def missing_profile(profile: dict | None) -> list[str]:
    return [key for key in PROFILE if not (profile or {}).get(key)]


def state(result: dict, saved: dict | None, profile: dict | None) -> dict:
    answers = (saved or {}).get("answers", [])
    have = {a["key"] for a in answers}
    questions = for_result(result)
    if result.get("ask_if_female") and (profile or {}).get("sex") == "female":
        questions = [*questions, _PREGNANCY]
    return {"answers": answers, "questions": [q for q in questions if q["key"] not in have],
            "profile_missing": missing_profile(profile)}


def warning_signs(pairs: list[tuple[str, str]]) -> list[str]:
    """Emergency signs in the late answers. A plain "yes" counts as saying what the question asked."""
    flags: list[str] = []
    for question, answer in pairs:
        text = f"{answer}. {question}" if _YES.search(answer) else answer
        flags += [f for f in redflags.emergencies(text) if f not in flags]
    return flags
