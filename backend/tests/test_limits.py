"""Nobody can use up the free AI for everyone else: limits per person, the bot check, and throwaway accounts."""
import pytest
from sqlalchemy import text

from backend import security
from backend.config import settings
from backend.db import SessionLocal

from .test_api import begin, say


def used(kind, count):
    """Pretend the whole site has already had this many turns today."""
    with SessionLocal() as db:
        for _ in range(count):
            security.rate_limit(db, f"{kind}:all", None, 86400)


def fresh_check(p):
    aid = begin(p)
    assert say(p, aid, "My head hurts", 1).status_code == 200
    return aid


def test_checks_are_counted_per_person(anyone, person, ai, monkeypatch):
    monkeypatch.setattr(settings, "ASSESSMENTS_PER_USER_PER_DAY", 3)
    for _ in range(3):
        fresh_check(person)
    r = person.post("/assessments")
    assert r.status_code == 429 and "3 checks" in r.json()["detail"]
    other = anyone(uid="u2", email="b@example.com")
    other.onboard()
    assert other.post("/assessments").status_code == 201  # one person's limit is nobody else's problem


def test_a_busy_day_never_refuses_a_first_check(anyone, person, ai, monkeypatch):
    monkeypatch.setattr(settings, "ASSESSMENTS_BUSY_AFTER", 4)
    fresh_check(person)
    used("assess", 10)
    assert "busy day" in person.post("/assessments").json()["detail"]
    late = anyone(uid="u2", email="b@example.com")
    late.onboard()
    assert late.post("/assessments").status_code == 201


@pytest.fixture
def bot_check(monkeypatch):
    monkeypatch.setattr(settings, "TURNSTILE_SITE_KEY", "site")
    monkeypatch.setattr(settings, "TURNSTILE_SECRET_KEY", "secret")
    sent = []

    def post(url, data, **_):
        sent.append(data)
        if data["response"] == "down":
            raise security.httpx.ConnectError("no")
        return type("R", (), {"json": lambda self: {"success": data["response"] == "good"}})()
    monkeypatch.setattr(security.httpx, "post", post)
    return sent


def test_everything_that_spends_ai_needs_a_person(person, ai, bot_check):
    for path, body in (("/assessments", None), ("/foods/check", {"food": "rice", "condition": "diabetes"}),
                       ("/medicines/guide", {"medicines": ["metformin"], "condition": ""}),
                       ("/plans/custom", {"condition": "vitiligo"})):
        r = person.post(path, json=body)
        assert r.status_code == 403, path
        assert r.json()["detail"]["code"] == "human_required" and r.json()["detail"]["site_key"] == "site"
    assert not ai.asked
    assert person.get("/assessments").status_code == 200  # reading your own records never asks

    assert person.post("/me/human", json={"token": "bad"}).status_code == 400
    assert person.post("/assessments").status_code == 403
    assert person.post("/me/human", json={"token": "good"}).status_code == 200
    assert person.post("/assessments").status_code == 201
    assert bot_check[-1] == {"secret": "secret", "response": "good"}  # nothing about the person is sent


def test_an_unwell_person_is_not_locked_out_when_the_bot_check_is_down(person, bot_check):
    assert person.post("/me/human", json={"token": "down"}).status_code == 200
    assert person.post("/assessments").status_code == 201


def test_no_bot_check_without_both_keys(person, monkeypatch):
    monkeypatch.setattr(settings, "TURNSTILE_SITE_KEY", "site")
    assert person.post("/assessments").status_code == 201


def test_throwaway_addresses_cannot_join(anyone):
    r = anyone(uid="x", email="abc@Mailinator.com").get("/me")
    assert r.status_code == 403 and r.json()["detail"]["code"] == "email_not_allowed"


def test_one_network_cannot_make_endless_accounts(anyone, monkeypatch):
    monkeypatch.setattr(settings, "NEW_ACCOUNTS_PER_NETWORK_PER_DAY", 2)
    codes = [anyone(uid=f"n{i}", email=f"n{i}@example.com").get("/me").status_code for i in range(3)]
    assert codes == [200, 200, 429]
    assert anyone(uid="n0", email="n0@example.com").get("/me").status_code == 200  # existing accounts still work


def test_no_network_address_is_stored(person):
    with SessionLocal() as db:
        keys = list(db.scalars(text("SELECT key FROM rate_limits")))
    assert any(k.startswith("new:") for k in keys) and not any("testclient" in k or "127.0.0.1" in k for k in keys)


def test_floods_are_stopped_early(_app, monkeypatch):
    monkeypatch.setattr(settings, "REQUESTS_PER_MINUTE", 3)
    codes = [_app.get("/api/plans").status_code for _ in range(5)]
    assert codes[:3] == [200] * 3 and codes[-1] == 429
    assert _app.get("/api/health").status_code == 200
