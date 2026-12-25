"""'Can I eat this?' and the medicines guide."""
from backend.ai import foodcheck, llm, medicines


def answers(monkeypatch, reply):
    """A stand-in model that records what it was asked."""
    asked = []

    def ask(messages, shape, **_):
        asked.append(messages)
        if reply is None:
            raise llm.ModelsUnavailable
        return shape.model_validate(reply)
    monkeypatch.setattr(llm, "ask", ask)
    return asked


FOOD = {"recognised": True, "food": "Mango", "verdict": "small_portions", "why": "Sweet but full of fibre.",
        "amount": "1 small mango", "swaps": [], "watch": []}
GUIDE = {"together": [], "medicines": [{
    "given": "spironolactone", "recognised": True, "name": "spironolactone", "what_for": "Heart failure and blood pressure.",
    "side_effects": [{"effect": "Feeling thirsty", "how_common": "common", "what_helps": "Sip water; coconut water helps."}],
    "food_and_drink": ["Avoid salt substitutes"], "call_doctor": ["Muscle weakness"]}]}


# --- can I eat this? --------------------------------------------------------------------------------------

def test_the_reviewed_plan_answers_without_any_ai(person, monkeypatch):
    asked = answers(monkeypatch, FOOD)
    r = person.post("/foods/check", json={"food": "achar", "plan_id": "high-blood-pressure"}).json()
    assert r["verdict"] == "avoid" and r["reviewed"] and r["group"] == "Very salty foods" and r["sources"]
    assert asked == []


def test_a_condition_name_finds_its_reviewed_plan(person, monkeypatch):
    answers(monkeypatch, FOOD)
    r = person.post("/foods/check", json={"food": "brown rice", "condition": "type 2 diabetes"}).json()
    assert r["verdict"] == "good" and r["plan"]["id"] == "type-2-diabetes"


def test_exact_names_only_so_mango_is_not_dried_mango(person, monkeypatch):
    asked = answers(monkeypatch, FOOD)
    r = person.post("/foods/check", json={"food": "mango", "plan_id": "type-2-diabetes"}).json()
    assert r["verdict"] == "small_portions" and not r["reviewed"] and len(asked) == 1
    assert "type 2 diabetes" in asked[0][1]["content"].lower()


def test_medicines_typed_on_the_page_reach_the_model(person, monkeypatch):
    person.patch("/me", json={"profile": {"medications": "atorvastatin"}})
    asked = answers(monkeypatch, FOOD)
    person.post("/foods/check", json={"food": "grapefruit", "medicines": ["amlodipine"]})
    assert "atorvastatin, amlodipine" in asked[0][1]["content"]


def test_potassium_foods_get_a_caution_with_medicines_that_hold_potassium(person, monkeypatch):
    answers(monkeypatch, {**FOOD, "food": "Coconut water", "verdict": "good", "watch": []})
    r = person.post("/foods/check", json={"food": "coconut water", "medicines": ["telmisartan"]}).json()
    assert r["verdict"] == "small_portions" and "potassium" in r["watch"][0]
    plain = person.post("/foods/check", json={"food": "coconut water", "medicines": ["omeprazole"]}).json()
    assert plain["verdict"] == "good" and plain["watch"] == []


def test_an_allergy_always_wins(person, monkeypatch):
    person.patch("/me", json={"profile": {"allergies": "peanuts"}})
    answers(monkeypatch, {**FOOD, "food": "Peanut chikki", "verdict": "fine"})
    r = person.post("/foods/check", json={"food": "peanut chikki"}).json()
    assert r["verdict"] == "avoid" and "peanut" in r["watch"][0]


def test_not_a_food(person, monkeypatch):
    answers(monkeypatch, {**FOOD, "recognised": False})
    assert person.post("/foods/check", json={"food": "my laptop"}).status_code == 422


def test_food_questions_have_a_daily_limit(person, monkeypatch):
    answers(monkeypatch, FOOD)
    codes = [person.post("/foods/check", json={"food": f"food {i}"}).status_code for i in range(13)]
    assert codes[:12] == [200] * 12 and codes[12] == 429


def test_food_check_needs_sign_in(person):
    assert person.client.post("/api/foods/check", json={"food": "mango"}).status_code == 401


# --- medicines --------------------------------------------------------------------------------------------

def test_medicine_guide(person, monkeypatch):
    asked = answers(monkeypatch, {**GUIDE, "medicines": [{**GUIDE["medicines"][0], "given": "metformin", "name": "metformin",
                                                           "side_effects": [{"effect": "Upset stomach", "how_common": "common",
                                                                             "what_helps": "Take it with food."}]}]})
    r = person.post("/medicines/guide", json={"medicines": ["metformin"], "condition": "diabetes"}).json()
    assert r["medicines"][0]["side_effects"][0]["what_helps"] == "Take it with food." and not r["potassium_caution"]
    assert "metformin" in asked[0][1]["content"] and "Never give or change a dose" in asked[0][0]["content"]


def test_potassium_tips_get_a_caution_when_they_could_harm(person, monkeypatch):
    answers(monkeypatch, GUIDE)
    r = person.post("/medicines/guide", json={"medicines": ["spironolactone"]}).json()
    assert r["potassium_caution"] and "Check with your doctor first" in r["medicines"][0]["side_effects"][0]["what_helps"]


def test_no_caution_for_people_it_cannot_harm():
    guide = medicines.Guide.model_validate({**GUIDE, "medicines": [{**GUIDE["medicines"][0], "given": "omeprazole"}]})
    tidy = medicines.tidy(guide, ["omeprazole"], "acidity omeprazole")
    assert "Check with your doctor" not in tidy["medicines"][0]["side_effects"][0]["what_helps"]


def test_medicine_list_is_validated(person):
    assert person.post("/medicines/guide", json={"medicines": []}).status_code == 422
    assert person.post("/medicines/guide", json={"medicines": ["x" * 81]}).status_code == 422
    assert person.post("/medicines/guide", json={"medicines": [f"m{i}" for i in range(9)]}).status_code == 422


def test_medicines_when_ai_is_down(person, monkeypatch):
    answers(monkeypatch, None)
    assert person.post("/medicines/guide", json={"medicines": ["metformin"]}).status_code == 503


def test_library_lookup_handles_both_sides():
    assert foodcheck.from_library("rice", "type-2-diabetes") is None  # white and brown rice: the model explains
    assert foodcheck.from_library("pickles", "high-blood-pressure")["level"] == "very_high"


def test_dose_talk_is_removed_even_if_the_model_slips():
    guide = medicines.Guide.model_validate({**GUIDE, "medicines": [{**GUIDE["medicines"][0], "given": "metformin", "side_effects": [
        {"effect": "Upset stomach", "how_common": "common", "what_helps": "Take with a full meal. Start with a low dose if possible."},
        {"effect": "Nausea", "how_common": "common", "what_helps": "Take 500 mg at night."}]}]})
    tips = [s["what_helps"] for s in medicines.tidy(guide, ["metformin"], "diabetes")["medicines"][0]["side_effects"]]
    assert tips == ["Take with a full meal.", "Tell your doctor if it bothers you."]
