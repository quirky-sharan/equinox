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


def test_schema_is_strict_enough_for_the_provider():
    def check(node):
        if isinstance(node, dict):
            if node.get("type") == "object":
                assert node["additionalProperties"] is False and set(node["required"]) == set(node["properties"])
            for value in node.values():
                check(value)
    for shape in (engine.Turn, engine.Summary, engine.CallOutcome):
        check(llm._strict_schema(shape.model_json_schema()))
