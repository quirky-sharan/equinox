import json
import re

import pytest

from backend.ai import engine, llm, plans

from .test_api import complete

LIBRARY = plans._DIR
FOODS = json.loads((LIBRARY / "foods.json").read_text(encoding="utf-8"))
ALL = [p for path in sorted(LIBRARY.glob("*.json")) if path.name != "foods.json"
       for p in json.loads(path.read_text(encoding="utf-8"))]
COUNTRIES = ["IN", "JP", "TH", "SA", "NG", "GB", "US", "BR", None]


# --- the reviewed library ---------------------------------------------------------------------------------

def test_library_is_complete_and_consistent():
    assert len({p["id"] for p in ALL}) == len(ALL) >= 30
    regions = set(FOODS["regions"]) | {"tropical"}
    for food in FOODS["foods"].values():
        assert food["examples"]["global"] and set(food["examples"]) <= set(FOODS["regions"]) | {"global"}
    for plan in ALL:
        assert plan["avoid"] or plan["eat"], plan["id"]
        for item in plan["avoid"]:
            assert item["food"] in FOODS["foods"] and item["level"] in plans.LEVELS and item["why"], (plan["id"], item)
        for item in plan["eat"]:
            assert item["food"] in FOODS["foods"] and "level" not in item and item["why"], (plan["id"], item)
        for item in plan["lifestyle"]:
            assert item["kind"] in plans.KINDS and item["title"] and item["detail"], (plan["id"], item)
            assert set(item.get("regions", [])) <= regions
        for step in plan["day"]:
            assert set(step.get("foods", [])) <= set(FOODS["foods"]), (plan["id"], step)
        assert len(plan["lifestyle"]) >= 3 and len(plan["doctor"]) >= 3, plan["id"]
        assert plan["sources"] and all(s["url"].startswith("https://") and s["publisher"] for s in plan["sources"])
        for pattern in plan["match"] + plan.get("exclude", []):
            re.compile(pattern)


def test_country_lists_do_not_overlap():
    seen: dict[str, str] = {}
    for key, region in FOODS["regions"].items():
        for code in region["countries"].split():
            assert code not in seen, f"{code} is in {seen.get(code)} and {key}"
            seen[code] = key


@pytest.mark.parametrize("country", COUNTRIES)
def test_every_plan_builds_everywhere(country):
    for item in plans.index():
        built = plans.build(item["id"], country)
        assert all(food["examples"] for food in built["avoid"] + built["eat"]), (item["id"], country)
        assert [f["level"] for f in built["avoid"]] == sorted((f["level"] for f in built["avoid"]), key=plans.LEVELS.index)


def test_foods_are_named_for_the_region():
    india = plans.build("kidney-stones", "IN")
    usa = plans.build("kidney-stones", "US")
    salty = lambda plan: next(f for f in plan["avoid"] if f["food"] == "salty")["examples"]  # noqa: E731
    assert india["region"] == "South Asia" and "papad" in salty(india)
    assert usa["region"].startswith("North America") and "papad" not in salty(usa)
    assert plans.build("kidney-stones", "XX")["region"] is None  # unknown country: global examples


def test_kidney_stones_get_the_facts_right():
    plan = plans.build("kidney-stones", "IN")
    assert any(f["food"] == "citrus" for f in plan["eat"])  # citrate protects; citrus is not banned
    assert any("Tomato" in m["myth"] for m in plan["myths"])
    assert next(f for f in plan["avoid"] if f["food"] == "salty")["level"] == "very_high"


def test_regional_advice_only_where_it_applies():
    titles = lambda c: [i["title"] for i in plans.build("diarrhoea", c)["lifestyle"]]  # noqa: E731
    assert "Make water safe" in titles("IN") and "Make water safe" not in titles("GB")
    assert "Make water safe" in titles(None)


def test_masks_only_where_they_help():
    masked = {p["id"] for p in ALL if any(re.search(r"\b(n95|ffp2|wear a (well-fitting )?mask)", i["detail"].lower()) for i in p["lifestyle"])}
    assert masked == {"asthma", "cold-and-flu"}


def test_allergies_hide_matching_foods():
    plan = plans.build("high-cholesterol", "IN", allergies="peanuts and walnuts")
    nuts = next(f for f in plan["eat"] if f["food"] == "nuts_seeds")["examples"]
    assert plan["allergy_filtered"] and not any("peanut" in e or "walnut" in e for e in nuts)


@pytest.mark.parametrize("name, expected", [
    ("Kidney stone (renal colic)", "kidney-stones"),
    ("Iron deficiency anaemia", "iron-deficiency-anaemia"),
    ("High blood pressure (hypertension)", "high-blood-pressure"),
    ("Tension-type headache", "migraine"),
    ("Viral upper respiratory infection", "cold-and-flu"),
    ("Gastritis", "acid-reflux"),
    ("Type 2 diabetes", "type-2-diabetes"),
    ("Sickle cell anaemia", None),
    ("Low blood pressure", None),
    ("Hyperthyroidism", None),
    ("Subarachnoid haemorrhage", None),
    ("Strep throat (streptococcal pharyngitis)", None),
    ("Acute kidney injury", None),
    ("Mouth ulcer", None),
])
def test_matching_avoids_look_alikes(name, expected):
    found = plans.matching(name)
    assert (found[0]["id"] if found else None) == expected


# --- the API ----------------------------------------------------------------------------------------------

def test_library_and_plans_are_public(_app):
    listed = _app.get("/api/plans").json()["plans"]
    assert {"id", "title", "category", "aka", "intro"} <= set(listed[0])
    plan = _app.get("/api/plans/kidney-stones?country=IN").json()
    assert plan["region"] == "South Asia" and plan["reviewed"]
    guessed = _app.get("/api/plans/kidney-stones", headers={"x-vercel-ip-country": "JP"}).json()
    assert guessed["country"] == "JP"
    assert _app.get("/api/plans/nothing").status_code == 404
    assert _app.get("/api/plans/kidney-stones?country=india").status_code == 422


def test_a_finished_check_gets_its_plan(person, ai):
    aid, _ = complete(person)  # the stand-in summary says migraine
    found = person.get(f"/assessments/{aid}/plan").json()
    assert found["plan"]["id"] == "migraine" and found["plan"]["country"] == "IN" and not found["can_write"]


def test_profile_conditions_are_offered_too(person, ai):
    assert person.patch("/me", json={"profile": {"conditions": "type 2 diabetes"}}).status_code == 200
    aid, _ = complete(person)
    assert {"id": "type-2-diabetes", "title": "Type 2 diabetes and prediabetes"} in person.get(f"/assessments/{aid}/plan").json()["more"]


def test_no_diet_plan_in_an_emergency(person, ai):
    ai.summary.urgency = "emergency"
    ai.summary.possibilities = [engine.Possibility(name="Angina", fit="strong", why="", sources=[])]
    aid, _ = complete(person)
    found = person.get(f"/assessments/{aid}/plan").json()
    assert found["plan"] is None and not found["can_write"]
    assert person.post(f"/assessments/{aid}/plan").json()["ai_plan"] is None


def _ai_plan(**changes):
    return plans.AiPlan(**{
        "recognised": True, "title": "Rosacea", "intro": "Triggers matter.",
        "avoid": [plans.AiFood(name="Hot drinks", examples=["very hot chai"], level="moderate", why="Flushing.", amount=""),
                  plans.AiFood(name="Alcohol", examples=["red wine"], level="high", why="Flushing.", amount="")],
        "eat": [plans.AiGood(name="Cool water", examples=["water"], why="Cools.", amount="")],
        "myths": [], "lifestyle": [plans.AiHabit(kind="protect", title="Sunscreen", detail="Daily.")],
        "day": [plans.AiStep(when="Morning", what="Sunscreen.")], "doctor": ["Eye pain"], **changes})


class Writer(list):
    """A stand-in model for plans: remembers each prompt and answers with .plan."""
    plan = None


@pytest.fixture
def writer(monkeypatch):
    calls = Writer()
    calls.plan = _ai_plan()
    others = llm.ask  # the check's own stand-in, when a test also uses `ai`

    def ask(messages, shape, **options):
        if shape is not plans.AiPlan:
            return others(messages, shape, **options)
        calls.append(messages)
        return calls.plan
    monkeypatch.setattr(llm, "ask", ask)
    return calls


def test_an_ai_plan_is_written_once_when_the_library_has_none(person, ai, writer):
    ai.summary.possibilities = [engine.Possibility(name="Rosacea", fit="strong", why="", sources=[])]
    aid, _ = complete(person)
    assert person.get(f"/assessments/{aid}/plan").json()["can_write"]
    written = person.post(f"/assessments/{aid}/plan").json()["ai_plan"]
    assert written["title"] == "Rosacea" and written["reviewed"] is False
    assert [f["level"] for f in written["avoid"]] == ["high", "moderate"]
    assert person.post(f"/assessments/{aid}/plan").json()["ai_plan"] == written and len(writer) == 1
    assert person.get(f"/assessments/{aid}/plan").json()["ai_plan"] == written
    assert "Asha" not in json.dumps(writer) and "a@example.com" not in json.dumps(writer)


def test_custom_plans_prefer_the_library(person, writer):
    assert person.post("/plans/custom", json={"condition": "kidney stones"}).json()["reviewed"] is True
    assert writer == []
    assert person.post("/plans/custom", json={"condition": "rosacea"}).json()["title"] == "Rosacea"
    writer.plan = _ai_plan(recognised=False)
    assert person.post("/plans/custom", json={"condition": "my car is broken"}).status_code == 422


def test_custom_plans_need_sign_in_and_are_limited(_app, person, writer):
    assert _app.post("/api/plans/custom", json={"condition": "rosacea"}).status_code == 401
    codes = [person.post("/plans/custom", json={"condition": "rosacea"}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_ai_outage_is_reported_kindly(person, monkeypatch):
    def down(*_, **__):
        raise llm.ModelsUnavailable
    monkeypatch.setattr(llm, "ask", down)
    assert person.post("/plans/custom", json={"condition": "rosacea"}).status_code == 503


def test_indian_kitchen_words_stay_in_south_asia():
    import re
    words = re.compile(r"\b(chaas|dal|rotis?|papads?|atta|curd|dahi|ghee|jaggery|namkeen|achar|maida)\b", re.I)

    def texts(value):
        if isinstance(value, dict):
            for key, inner in value.items():
                if key not in ("sources", "id"):
                    yield from texts(inner)
        elif isinstance(value, list):
            for inner in value:
                yield from texts(inner)
        elif isinstance(value, str):
            yield value

    for plan in plans.index():
        for country in ("US", "GB", "JP", None):
            found = [t for t in texts(plans.build(plan["id"], country)) if words.search(t) or "yoghurt, yoghurt" in t.lower()]
            assert not found, (plan["id"], country, found)
    assert "dal" in str(plans.build("high-blood-pressure", "IN"))
