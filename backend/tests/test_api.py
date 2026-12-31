import time

import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from sqlalchemy import text

from backend.config import Settings
from backend.db import SessionLocal
from backend.models import Appointment, Assessment, Consent, Message, User

from .conftest import token


def begin(p):
    r = p.post("/assessments")
    assert r.status_code == 201, r.text
    return r.json()["id"]


def say(p, aid, text, seq):
    return p.post(f"/assessments/{aid}/answers", json={"text": text, "seq": seq})


def complete(p, answers=3):
    aid = begin(p)
    for i in range(answers):
        assert say(p, aid, "My head hurts", 1 + 2 * i).status_code == 200
    r = p.post(f"/assessments/{aid}/finish")
    assert r.status_code == 200, r.text
    return aid, r.json()


# --- sign-in ---------------------------------------------------------------------------------------------

def test_requires_sign_in(_app):
    for path in ("/me", "/assessments", "/appointments", "/trends", "/care/nearby?lat=1&lng=1"):
        assert _app.get(f"/api{path}").status_code == 401


@pytest.mark.parametrize("bad", [
    {"exp": int(time.time()) - 100}, {"aud": "someone-else"}, {"iss": "https://evil.example"}, {"sub": ""},
])
def test_rejects_bad_tokens(anyone, bad):
    assert anyone(**({"uid": bad["sub"]} if "sub" in bad else bad)).get("/me").status_code == 401


def test_rejects_forged_and_old_demo_tokens(_app):
    forged = token(key=rsa.generate_private_key(public_exponent=65537, key_size=2048))
    unsigned = __import__("jwt").encode({"sub": "u1"}, None, algorithm="none")
    for t in (forged, unsigned, "demo-token-xyz"):
        assert _app.get("/api/me", headers={"Authorization": f"Bearer {t}"}).status_code == 401


def test_an_unconfirmed_email_locks_nobody_out_but_proves_nothing(anyone, ai):
    p = anyone(email="caller@example.com", email_verified=False)  # on the AI calls list, but is it really them?
    assert p.onboard().status_code == 200
    me = p.get("/me").json()
    assert me["email_confirmed"] is False and me["can_use_ai_calls"] is False
    assert p.post("/assessments").status_code == 201
    assert p.get("/appointments/clinics").status_code == 403
    for path, body in (("/family/invites", {"email": "b@example.com", "relation": "Mother"}), ("/family/invites/look", {"code": "ABCDEFGH"}),
                       ("/family/invites/accept", {"code": "ABCDEFGH", "relation": "Son"})):
        r = p.post(path, json=body)
        assert r.status_code == 403 and r.json()["detail"]["code"] == "email_unverified", path
    confirmed = anyone(email="caller@example.com").get("/me").json()  # the same account, a newer token
    assert confirmed["email_confirmed"] and confirmed["can_use_ai_calls"]


# --- consent ---------------------------------------------------------------------------------------------

def test_nothing_works_before_consent(anyone):
    p = anyone()
    assert p.get("/me").json()["needs_consent"] is True
    r = p.post("/assessments")
    assert r.status_code == 403 and r.json()["detail"]["code"] == "consent_required"


@pytest.mark.parametrize("change", [
    {"terms": False}, {"health_data": False}, {"adult": False}, {"birth_year": time.gmtime().tm_year - 17},
    {"country": "india"}, {"is_admin": True},
])
def test_onboarding_rejects_incomplete_or_underage(anyone, change):
    assert anyone().onboard(**change).status_code == 422


def test_consent_is_recorded_and_new_terms_ask_again(person, monkeypatch):
    with SessionLocal() as db:
        kinds = {c.kind: c.granted for c in db.query(Consent)}
    assert kinds == dict.fromkeys(("adult", "terms", "privacy", "disclaimer", "health_data", "training"), True)
    monkeypatch.setattr("backend.legal.LEGAL_VERSION", "2099-01-01")
    assert person.get("/me").json()["needs_consent"] is True


# --- assessments -----------------------------------------------------------------------------------------

def test_full_assessment(person, ai):
    aid, done = complete(person)
    assert done["status"] == "completed" and done["result"]["headline"] == "This could be a migraine"
    # Source 99 was invented by the model and must be gone; source 1 must be a real MedlinePlus page.
    assert done["result"]["possibilities"][0]["sources"] == [1]
    assert done["result"]["sources"][0]["url"].startswith("https://medlineplus.gov/")
    assert person.get("/assessments").json()[0]["id"] == aid
    assert person.post(f"/assessments/{aid}/rating", json={"rating": 5}).status_code == 200
    assert person.post(f"/assessments/{aid}/rating", json={"rating": 9}).status_code == 422
    assert person.delete(f"/assessments/{aid}").status_code == 204
    with SessionLocal() as db:
        assert db.query(Message).count() == 0


def test_name_and_email_never_reach_the_model(person, ai):
    complete(person)
    sent = str(ai.asked)
    assert "Asha" not in sent and "example.com" not in sent


def test_reload_reuses_untouched_assessment(person):
    assert begin(person) == begin(person)


def test_emergency_overrides_a_calm_model(person, ai):
    aid = begin(person)
    r = say(person, aid, "crushing chest pain and sweating", 1).json()
    assert r["kind"] == "emergency" and r["help"]["emergency"] == "112" and r["red_flags"]
    say(person, aid, "yes", 3)
    say(person, aid, "since an hour", 5)
    assert person.post(f"/assessments/{aid}/finish").json()["urgency"] == "emergency"


def test_dismissed_emergency_still_means_a_doctor_soon(person, ai):
    aid = begin(person)
    say(person, aid, "crushing chest pain and sweating", 1)
    person.post(f"/assessments/{aid}/dismiss-warning")
    say(person, aid, "it was last year", 3)
    say(person, aid, "fine now", 5)
    assert person.post(f"/assessments/{aid}/finish").json()["urgency"] == "soon"


def test_summary_needs_three_answers(person, ai):
    aid = begin(person)
    say(person, aid, "headache", 1)
    say(person, aid, "two days", 3)
    assert person.post(f"/assessments/{aid}/finish").status_code == 409


def test_emergency_warning_works_when_ai_is_down(person, ai):
    ai.down = True
    aid = begin(person)
    r = say(person, aid, "I can't breathe", 1)
    assert r.status_code == 200 and r.json()["kind"] == "emergency" and r.json()["saved"] is False


def test_crisis_ends_the_chat_and_is_not_sent_or_stored(person, ai):
    aid = begin(person)
    r = say(person, aid, "I want to kill myself", 1).json()
    assert r["kind"] == "crisis" and r["help"]["crisis_number"] == "14416"
    assert ai.asked == []
    with SessionLocal() as db:
        assert "kill" not in str([m.content for m in db.query(Message)])


def test_outage_keeps_answers_and_can_be_retried(person, ai):
    aid = begin(person)
    ai.down = True
    assert say(person, aid, "headache", 1).status_code == 503
    ai.down = False
    assert say(person, aid, "headache", 1).status_code == 200


def test_double_submit_is_refused(person, ai):
    aid = begin(person)
    assert say(person, aid, "headache", 1).status_code == 200
    assert say(person, aid, "headache", 1).status_code == 409


def test_summary_always_unlocks_by_the_seventh_answer(person, ai):
    aid = begin(person)
    for i in range(7):
        r = say(person, aid, "hmm", 1 + 2 * i).json()
    assert r["ready"] is True and r["done"] is False


def test_questions_continue_after_the_summary_unlocks_and_stop_at_fifteen(person, ai):
    aid = begin(person)
    ai.turn.ready = True
    for i in range(14):
        if i == 10:  # stay under the 12-answers-a-minute limit
            with SessionLocal() as db:
                db.execute(text("DELETE FROM rate_limits"))
                db.commit()
        r = say(person, aid, "more detail", 1 + 2 * i).json()
        assert r["kind"] == "question" and r["done"] is False
    assert r["ready"] is True and r["quick_replies"]
    last = say(person, aid, "that's all", 29).json()
    assert last["done"] is True and last["quick_replies"] == []
    assert "last answer" in ai.asked[-1][1]["content"]
    assert say(person, aid, "one more", 31).status_code == 409
    assert person.get(f"/assessments/{aid}").json()["done"] is True
    assert person.post(f"/assessments/{aid}/finish").status_code == 200


def test_model_cannot_finish_too_early(person, ai):
    ai.turn.ready = True
    aid = begin(person)
    for i in range(3):
        assert say(person, aid, "headache", 1 + 2 * i).json()["ready"] is False
    assert say(person, aid, "headache", 7).json()["ready"] is True


def test_the_interview_gets_the_right_clinical_guide(person, ai):
    say(person, begin(person), "I have had a bad headache since yesterday", 1)
    assert "## Headache" in ai.asked[-1][1]["content"]


def test_body_of_unstated_size_is_refused(person):
    r = person.client.post("/api/assessments", content=iter([b"{}"]), headers={**person.headers, "Content-Type": "application/json"})
    assert r.status_code == 411


def test_daily_limit(person):
    for _ in range(5):
        aid = begin(person)
        with SessionLocal() as db:
            db.get(Assessment, aid).status = "completed"
            db.commit()
    r = person.post("/assessments")
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0


# --- privacy ---------------------------------------------------------------------------------------------

def test_people_cannot_see_each_others_data(person, anyone, ai):
    aid, _ = complete(person)
    other = anyone(uid="u2", email="b@example.com")
    other.onboard()
    assert other.get(f"/assessments/{aid}").status_code == 404
    assert other.delete(f"/assessments/{aid}").status_code == 404
    assert other.post(f"/assessments/{aid}/finish").status_code == 404
    assert say(other, aid, "x", 1).status_code == 404
    assert other.get("/assessments").json() == []


def test_injection_strings_are_just_text(person, ai):
    evil = "'; DROP TABLE users; --"
    assert person.patch("/me", json={"name": evil}).json()["name"] == evil
    assert person.get(f"/assessments/{evil}").status_code == 404
    assert person.get("/me").status_code == 200


def test_profile_is_validated(person):
    assert person.patch("/me", json={"profile": {"height_cm": 170, "allergies": "penicillin"}}).status_code == 200
    assert person.patch("/me", json={"profile": {"height_cm": 9999}}).status_code == 422
    assert person.patch("/me", json={"email": "x@y.z"}).status_code == 422
    assert person.patch("/me", json={"profile": {"allergies": "x" * 601}}).status_code == 422


def test_turning_training_off_withdraws_past_data(person, ai):
    complete(person)
    person.patch("/me", json={"training_opt_in": False})
    with SessionLocal() as db:
        assert db.query(Assessment).filter_by(training_ok=True).count() == 0


def test_moving_to_europe_turns_training_off(person, ai):
    assert person.patch("/me", json={"country": "US"}).json()["training_opt_in"] is True
    assert person.patch("/me", json={"country": "DE"}).json()["training_opt_in"] is False


def test_region_is_public(_app):
    got = _app.get("/api/region?country=DE").json()
    assert got["help"]["emergency"] == "112" and got["training_default"] is False
    assert _app.get("/api/region").json() == {**_app.get("/api/region").json(), "country": None, "training_default": False}
    assert _app.get("/api/region?country=<script>").status_code == 422


def test_export_and_delete_account(person, ai):
    complete(person)
    data = person.get("/me/export").json()
    assert data["account"]["email"] == "a@example.com" and len(data["assessments"][0]["messages"]) == 7
    assert person.delete("/me").status_code == 204
    with SessionLocal() as db:
        assert [db.query(m).count() for m in (User, Assessment, Message, Consent, Appointment)] == [0] * 5


def test_trends_hide_small_groups(anyone, ai):
    for i in range(5):
        p = anyone(uid=f"t{i}", email=f"t{i}@example.com")
        p.onboard()
        complete(p)
        assert bool(p.get("/trends").json()["topics"]) is (i == 4)


# --- the server itself -----------------------------------------------------------------------------------

def test_responses_are_not_cached_and_large_bodies_refused(person):
    assert person.get("/me").headers["cache-control"] == "no-store"
    assert person.patch("/me", json={"name": "x" * 70000}).status_code == 413


@pytest.mark.parametrize("change", [
    {"DATABASE_URL": "sqlite:///x.db"}, {"FIREBASE_PROJECT_ID": ""}, {"FIREBASE_AUTH_EMULATOR_HOST": "localhost:9099"},
])
def test_unsafe_production_setup_refuses_to_start(change):
    good = {"ENVIRONMENT": "production", "DATABASE_URL": "postgresql://u:p@h/d", "FIREBASE_PROJECT_ID": "p",
            "FIREBASE_AUTH_EMULATOR_HOST": ""}
    Settings(_env_file=None, **good).check()
    with pytest.raises(RuntimeError):
        Settings(_env_file=None, **{**good, **change}).check()
