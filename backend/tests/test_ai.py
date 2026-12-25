import json

import httpx
import pytest

from backend.ai import engine, llm
from backend.ai.retrieval import index

# Clinical terms the interview would produce -> the topic that must be among the top results.
CASES = {
    "migraine throbbing headache aura light sensitivity": "Migraine",
    "acid reflux heartburn burning chest after meals": "GERD",
    "appendicitis right lower abdominal pain nausea": "Appendicitis",
    "panic attack palpitations fear": "Panic Disorder",
    "polyuria thirst type 2 diabetes": "Diabetes Type 2",
    "urinary tract infection painful urination": "Urinary Tract Infections",
    "kidney stones flank pain blood in urine": "Kidney Stones",
    "asthma wheezing chest tightness": "Asthma",
    "iron deficiency anemia fatigue pale": "Anemia",
    "contact dermatitis itchy rash": "Rashes",
    "polycystic ovary syndrome irregular periods": "Polycystic Ovary Syndrome",
    "gastroenteritis vomiting diarrhea": "Gastroenteritis",
    "hives urticaria allergic reaction": "Hives",
    "hypothyroidism weight gain cold intolerance": "Hypothyroidism",
    "vertigo room spinning positional": "Dizziness and Vertigo",
    "sleep apnea snoring stop breathing at night": "Sleep Apnea",
    "vitamin D deficiency bone pain": "Vitamin D Deficiency",
    "irritable bowel syndrome bloating": "Irritable Bowel Syndrome",
    "gout big toe swelling": "Gout",
    "pneumonia cough fever": "Pneumonia",
    "deep vein thrombosis calf swelling": "Deep Vein Thrombosis",
    "depression low mood loss of interest": "Depression",
    "shingles burning rash one side": "Shingles",
    "dengue high fever joint pain": "Dengue",
    "carpal tunnel numbness hand": "Carpal Tunnel Syndrome",
    "heat exhaustion dizziness sweating": "Heat Illness",
    "hair loss stress": "Hair Loss",
    "knee osteoarthritis pain": "Osteoarthritis",
    "hypoglycemia shaking sweating": "Hypoglycemia",
}


def test_library_finds_the_right_topics():
    missed = [q for q, title in CASES.items() if title not in [s.title for s in index().search(q)]]
    assert len(missed) <= 1, missed


def test_library_understands_everyday_words():
    def titles(q):
        return [s.title for s in index().search(q)]
    assert "Fever" in titles("mujhe bukhar hai")
    assert "Diarrhea" in titles("loose motions since morning")
    assert index().search("qwertyuiop") == []


@pytest.fixture(autouse=True)
def rested():
    llm._resting.clear()


def reply(content, status=200, **headers):
    return httpx.Response(status, headers=headers, request=httpx.Request("POST", "https://x"),
                          json={"choices": [{"message": {"content": content}}]})


GOOD = json.dumps({"confirmed": True, "date": "d", "time": "t", "notes": "", "summary": "s"})


def test_moves_to_the_next_model_when_quota_runs_out(monkeypatch):
    seen = []

    def post(url, json, **_):
        seen.append(json["model"])
        return reply("", 429, **{"retry-after": "3600"}) if len(seen) == 1 else reply(GOOD)
    monkeypatch.setattr(httpx, "post", post)
    assert llm.ask([], engine.CallOutcome).confirmed
    assert len(set(seen)) == 2


def test_bad_output_is_never_passed_on(monkeypatch):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: reply('{"confirmed": "maybe"}'))
    with pytest.raises(llm.ModelsUnavailable):
        llm.ask([], engine.CallOutcome)


@pytest.fixture
def cloudflare(monkeypatch):
    monkeypatch.setattr(llm.settings, "CLOUDFLARE_ACCOUNT_ID", "acc")
    monkeypatch.setattr(llm.settings, "CLOUDFLARE_API_TOKEN", "token")


@pytest.mark.parametrize("failure", [429, 500, 401, 404, 400, "timeout", "offline"])
def test_a_second_company_answers_when_the_first_is_down(monkeypatch, cloudflare, failure):
    def post(url, headers, **_):
        if "groq" in url:
            if failure == "timeout":
                raise httpx.ReadTimeout("slow")
            if failure == "offline":
                raise httpx.ConnectError("down")
            return reply("", failure)
        assert url == "https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions"
        assert headers["Authorization"] == "Bearer token"  # each company only ever sees its own key
        return reply(GOOD)
    monkeypatch.setattr(httpx, "post", post)
    assert llm.ask([], engine.CallOutcome).confirmed


def test_a_model_out_of_quota_is_not_asked_first_again(monkeypatch):
    seen = []

    def post(url, json, **_):
        seen.append(json["model"])
        return reply("", 429, **{"retry-after": "3600"}) if "qwen" in json["model"] else reply(GOOD)
    monkeypatch.setattr(httpx, "post", post)
    llm.ask([], engine.CallOutcome)
    llm.ask([], engine.CallOutcome)
    assert [("qwen" in name) for name in seen] == [True, False, False]


def test_gives_up_before_the_server_would_cut_the_request(monkeypatch, cloudflare):
    clock = [0.0]

    def post(*_, timeout, **__):
        clock[0] += timeout
        raise httpx.ReadTimeout("slow")
    monkeypatch.setattr(llm.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(httpx, "post", post)
    with pytest.raises(llm.ModelsUnavailable):
        llm.ask([], engine.CallOutcome)
    assert clock[0] <= 55


@pytest.mark.parametrize("content", ["```json\n" + GOOD + "\n```", "Here you go: " + GOOD, json.loads(GOOD)])
def test_reads_answers_that_come_wrapped(monkeypatch, content):
    monkeypatch.setattr(httpx, "post", lambda *a, **k: reply(content))
    assert llm.ask([], engine.CallOutcome).confirmed


def test_schema_is_strict_enough_for_the_provider():
    def check(node):
        if isinstance(node, dict):
            if node.get("type") == "object":
                assert node["additionalProperties"] is False and set(node["required"]) == set(node["properties"])
            for value in node.values():
                check(value)
    for shape in (engine.Turn, engine.Summary, engine.CallOutcome):
        check(llm._strict_schema(shape.model_json_schema()))


# --- the urgency agrees with the model's own possibilities -------------------------------------------------

def _summary(urgency, *possibilities):
    return engine.Summary(
        headline="", urgency=urgency, explanation="", do=[], avoid=[], food_and_drink=[], watch_for=[], who_to_see="",
        when_to_go="", questions_for_doctor=[], profile_notes=[], clinician_note=engine.ClinicianNote(chief_complaint="", considerations=""),
        possibilities=[engine.Possibility(name=name, fit=fit, why="", sources=[]) for name, fit in possibilities])


def test_a_likely_emergency_is_never_left_at_a_lower_level():
    summary = _summary("urgent", ("Muscle strain", "possible"), ("Pulmonary embolism (blood clot in the lung)", "possible"))
    engine._consistent(summary, "", "")
    assert summary.urgency == "emergency"


def test_an_unlikely_emergency_does_not_raise_the_level():
    summary = _summary("self_care", ("Muscle strain", "strong"), ("Heart attack", "less_likely"))
    engine._consistent(summary, "", "")
    assert summary.urgency == "self_care"


def test_same_day_conditions_mean_today():
    summary = _summary("routine", ("Leptospirosis", "strong"), ("Dengue fever", "possible"))
    engine._consistent(summary, "", "")
    assert summary.urgency == "urgent"


def test_migraine_aura_on_the_pill_is_flagged_even_if_the_model_forgets():
    summary = _summary("self_care", ("Migraine with aura", "strong"))
    engine._consistent(summary, "zigzag lights before my migraines", "PROFILE\n- medicines: combined pill")
    assert summary.urgency == "soon" and "stroke" in summary.profile_notes[0].detail
