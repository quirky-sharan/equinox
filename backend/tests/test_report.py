"""The doctor's report is only made once everything a doctor needs has been answered."""
from types import SimpleNamespace as Q

from backend.ai import engine, report

from .test_api import complete


def test_every_basic_is_covered_or_asked():
    asked = [Q(topic="onset", question="When did the headache start?", options=["Today", ""]),
             Q(topic="warning_sign", question="Do you have a stiff neck?", options=["Yes", "No"])]
    found = report.open_questions(["severity", "place"], asked)
    keys = [q["key"] for q in found]
    assert "severity" not in keys and "place" not in keys
    assert found[0] == {"key": "onset", "question": "When did the headache start?", "options": ["Today"]}
    assert keys[-1] == "sign_1"
    assert {"severity", "place", *keys} >= set(report.BASICS)


def test_pregnancy_is_asked_only_where_it_matters():
    has = lambda **k: any(q["key"] == "pregnancy" for q in report.open_questions(list(report.BASICS), [], **k))  # noqa: E731
    assert has(sex="female", age=30)
    assert not has(sex="male", age=30) and not has(sex="female", age=70)
    assert not has(sex="female", age=30, said="my last period was a week ago")


def fill(state, **own):
    return {q["key"]: own.get(q["key"], "I don't know") for q in state["questions"]}


def test_all_questions_must_be_answered(person, ai):
    ai.summary.covered = [k for k in report.BASICS if k not in ("tried", "before")]
    ai.summary.open_questions = [engine.OpenQuestion(topic="tried", question="Have you taken a painkiller?", options=[])]
    aid, done = complete(person)
    assert [q["key"] for q in done["report"]["questions"]] == ["tried", "before"]
    assert set(done["report"]["profile_missing"]) == set(report.PROFILE)

    assert person.post(f"/assessments/{aid}/report", json={"answers": {"tried": "Paracetamol"}}).status_code == 422
    r = person.post(f"/assessments/{aid}/report", json={"answers": {"tried": "Paracetamol", "before": "No"}}).json()
    assert r["kind"] == "saved" and r["assessment"]["report"]["questions"] == []
    assert r["assessment"]["report"]["answers"][0] == {
        "key": "tried", "question": "Have you taken a painkiller?", "answer": "Paracetamol"}

    person.patch("/me", json={"profile": {
        "sex": "undisclosed", "height_cm": 160, "weight_kg": 60, "blood_group": "unknown", "allergies": "None",
        "medications": "None", "conditions": "None", "family_history": "None", "habits": "None"}})
    assert person.get(f"/assessments/{aid}").json()["report"]["profile_missing"] == []


def test_pregnancy_is_asked_once_the_form_says_female(person, ai):
    ai.summary.covered = list(report.BASICS)
    aid, done = complete(person)
    assert done["report"]["questions"] == []
    person.patch("/me", json={"profile": {"sex": "female"}})
    assert [q["key"] for q in person.get(f"/assessments/{aid}").json()["report"]["questions"]] == ["pregnancy"]
    r = person.post(f"/assessments/{aid}/report", json={"answers": {"pregnancy": "Not pregnant"}}).json()
    assert r["assessment"]["report"]["questions"] == [] and len(r["assessment"]["report"]["answers"]) == 1


def test_a_late_warning_sign_raises_the_alarm_and_can_be_taken_back(person, ai):
    ai.summary.covered = list(report.BASICS)
    ai.summary.open_questions = [engine.OpenQuestion(
        topic="warning_sign", question="Do you have crushing chest pain going into your arm?", options=["Yes", "No"])]
    aid, done = complete(person)
    assert done["urgency"] == "self_care"
    r = person.post(f"/assessments/{aid}/report", json={"answers": {"sign_1": "Yes"}}).json()
    assert r["kind"] == "emergency" and r["assessment"]["urgency"] == "emergency" and r["assessment"]["red_flags"]
    assert r["assessment"]["care"]["tests"] == []
    calmer = person.post(f"/assessments/{aid}/dismiss-warning").json()
    assert calmer["urgency"] == calmer["result"]["urgency"] == "soon"


def test_a_no_is_not_an_alarm(person, ai):
    ai.summary.covered = list(report.BASICS)
    ai.summary.open_questions = [engine.OpenQuestion(
        topic="warning_sign", question="Do you have crushing chest pain going into your arm?", options=[])]
    aid, _ = complete(person)
    assert person.post(f"/assessments/{aid}/report", json={"answers": {"sign_1": "No"}}).json()["kind"] == "saved"


def test_a_crisis_gets_help_and_is_not_stored(person, ai):
    aid, done = complete(person)
    r = person.post(f"/assessments/{aid}/report",
                    json={"answers": fill(done["report"], daily_life="I want to kill myself")}).json()
    assert r["kind"] == "crisis" and r["help"]
    assert person.get(f"/assessments/{aid}").json()["report"]["answers"] == []


def test_not_yours_not_yet(anyone, person, ai):
    aid, _ = complete(person)
    other = anyone(uid="u2", email="b@example.com")
    other.onboard()
    assert other.post(f"/assessments/{aid}/report", json={"answers": {}}).status_code == 404


def test_specialty_and_tests_come_only_from_our_lists(person, ai):
    ai.summary.specialty = "wizard"
    ai.summary.tests = [engine.SuggestedTest(id="cbc", why="To look for anaemia."), engine.SuggestedTest(id="magic", why="x")]
    _, done = complete(person)
    assert done["care"]["specialty"]["key"] == "neurology"  # migraine
    assert [t["id"] for t in done["care"]["tests"]] == ["cbc"]
