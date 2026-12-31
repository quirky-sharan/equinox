"""The optional second step at sign-in, phone accounts, and tests suggested from past checks."""
import time

import pytest

from backend import twostep
from backend.config import settings
from backend.db import SessionLocal
from backend.models import User


def code(secret, shift=0):
    return twostep.code_at(secret, int(time.time()) // 30 + shift)


@pytest.fixture
def protected(person):
    secret = person.post("/me/two-step/new").json()["secret"]
    on = person.post("/me/two-step/on", json={"secret": secret, "code": code(secret, -1)})
    assert on.status_code == 200
    return person, secret, on.json()


def test_codes_match_the_standard():
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # RFC 6238, appendix B
    assert [twostep.code_at(secret, t // 30) for t in (59, 1111111109, 2000000000)] == ["287082", "081804", "279037"]


def test_the_password_alone_is_no_longer_enough(protected):
    p, secret, on = protected
    for path in ("/me", "/assessments", "/me/export", "/family", "/tests"):
        r = p.get(path)
        assert r.status_code == 403 and r.json()["detail"]["code"] == "second_step", path
    assert p.delete("/me").status_code == 403
    p.headers["X-Pulse-Device"] = "made-up"
    assert p.get("/me").status_code == 403
    p.headers["X-Pulse-Device"] = on["device"]
    assert p.get("/me").json()["two_step"] is True


def test_a_code_works_once(protected):
    p, secret, _ = protected
    assert p.post("/me/two-step/verify", json={"code": "000000"}).status_code == 400
    now = code(secret)
    first = p.post("/me/two-step/verify", json={"code": f"{now[:3]} {now[3:]}", "remember": True})
    assert first.status_code == 200
    assert p.post("/me/two-step/verify", json={"code": now}).status_code == 400
    p.headers["X-Pulse-Device"] = first.json()["device"]
    assert p.get("/me").status_code == 200


def test_recovery_codes_work_once_each(protected):
    p, _, on = protected
    assert len(set(on["recovery_codes"])) == 8
    lost_phone = {"code": on["recovery_codes"][0].lower()}
    assert p.post("/me/two-step/verify", json=lost_phone).json()["recovery_left"] == 7
    assert p.post("/me/two-step/verify", json=lost_phone).status_code == 400
    with SessionLocal() as db:
        assert on["recovery_codes"][1].replace("-", "") not in str(db.query(User).one().recovery_codes)


def test_guessing_is_stopped(protected):
    p, _, _ = protected
    answers = [p.post("/me/two-step/verify", json={"code": "123456"}).status_code for _ in range(9)]
    assert 429 in answers and 200 not in answers


def test_turning_it_off_needs_a_code(protected):
    p, secret, on = protected
    assert p.post("/me/two-step/off", json={"code": code(secret)}).status_code == 403  # not this browser
    p.headers["X-Pulse-Device"] = on["device"]
    assert p.post("/me/two-step/off", json={"code": "000000"}).status_code == 400
    assert p.get("/me").json()["two_step"] is True
    assert p.post("/me/two-step/off", json={"code": code(secret)}).status_code == 204
    del p.headers["X-Pulse-Device"]
    assert p.get("/me").json()["two_step"] is False


def test_someone_elses_trusted_browser_does_not_count(protected, anyone):
    other = anyone(uid="u2", email="b@example.com")
    other.onboard()
    secret = other.post("/me/two-step/new").json()["secret"]
    other.post("/me/two-step/on", json={"secret": secret, "code": code(secret)})
    other.headers["X-Pulse-Device"] = protected[2]["device"]
    assert other.get("/me").status_code == 403


def test_the_shared_demo_cannot_be_locked(anyone):
    demo = anyone(uid="demo", email=settings.DEMO_EMAIL)
    demo.get("/me")
    assert demo.post("/me/two-step/new").status_code == 403


def test_a_phone_number_is_enough_for_an_account(anyone, monkeypatch):
    p = anyone(uid="ph", email=None, phone_number="+15555550100", email_verified=False)
    assert p.onboard().status_code == 200
    me = p.get("/me").json()
    assert me["phone"] == "+15555550100" and me["email"] == "" and not me["email_confirmed"] and not me["demo"]
    assert p.post("/family/invites", json={"email": "b@example.com", "relation": "Son"}).status_code == 403
    assert anyone(uid="none", email=None).get("/me").status_code == 401
    assert p.client.get("/api/region").json()["phone_sign_in"] is False
    monkeypatch.setattr(settings, "PHONE_SIGN_IN", True)
    assert p.client.get("/api/region").json()["phone_sign_in"] is True


def test_tests_are_suggested_from_past_checks(anyone):
    p = anyone(uid="demo", email=settings.DEMO_EMAIL)
    p.get("/me")
    found = p.get("/tests").json()["suggested"]
    assert [t["id"] for t in found] == ["ferritin", "tsh", "b12"]  # the blood count is on the list already
    assert found[0]["why"] and found[0]["headline"] and found[0]["assessment_id"]
    p.post("/tests", json={"test_id": "tsh", "assessment_id": found[1]["assessment_id"]})
    left = p.get("/tests").json()
    assert "tsh" not in [t["id"] for t in left["suggested"]] and "tsh" in [t["test_id"] for t in left["mine"]]


def test_no_checks_means_no_suggestions(person):
    assert person.get("/tests").json()["suggested"] == []
