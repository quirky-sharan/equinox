"""The shared demo login: ready to look at, safe to share, fresh every day."""
import pytest

from backend import demo, security
from backend.config import settings
from backend.db import SessionLocal
from backend.models import RateLimit


@pytest.fixture
def visitor(anyone):
    p = anyone(uid="demo", email=settings.DEMO_EMAIL, email_verified=False)
    assert p.get("/me").status_code == 200
    return p


def test_it_opens_on_a_full_account(visitor):
    me = visitor.get("/me").json()
    assert me["demo"] and not me["needs_consent"] and not me["training_opt_in"]
    checks = visitor.get("/assessments").json()
    assert len(checks) == 2
    questions = [visitor.get(f"/assessments/{c['id']}").json()["report"] for c in checks]
    assert [len(r["questions"]) for r in questions] == [2, 0] and not questions[1]["profile_missing"]
    assert visitor.get("/reminders").json() and visitor.get("/visits").json()
    mother = visitor.get("/family").json()[0]
    seen = visitor.get(f"/family/{mother['id']}/overview").json()
    assert seen["checks"] and seen["medicines"] and seen["visits"]


def test_visitors_cannot_break_it_for_the_next_one(visitor):
    link = visitor.get("/family").json()[0]["id"]
    for method, path, body in (("delete", "/me", None), ("delete", f"/family/{link}", None),
                               ("post", "/family/invites", {"email": "b@example.com", "relation": "Son"})):
        r = getattr(visitor, method)(path, **({"json": body} if body else {}))
        assert r.status_code == 403 and r.json()["detail"]["code"] == "demo", path
    assert visitor.patch("/me", json={"training_opt_in": True}).json()["training_opt_in"] is False


def test_what_visitors_typed_is_gone_the_next_day(visitor):
    visitor.post("/reminders", json={"medicine": "Something private", "times": ["10:00"], "starts_on": "2027-01-01"})
    visitor.patch("/me", json={"name": "Real Name"})
    assert len(visitor.get("/reminders").json()) == 2
    visitor.get("/me")
    assert len(visitor.get("/reminders").json()) == 2  # not wiped while someone is looking around
    with SessionLocal() as db:
        db.query(RateLimit).filter(RateLimit.key.like("demo:%")).delete(synchronize_session=False)
        db.commit()
    assert visitor.get("/me").json()["name"] == "Riya (demo)"
    assert [r["medicine"] for r in visitor.get("/reminders").json()] == ["Vitamin D3"]
    assert len(visitor.get("/family").json()) == 1


def test_nobody_else_is_a_demo(person, monkeypatch):
    assert person.get("/me").json()["demo"] is False and person.get("/assessments").json() == []
    monkeypatch.setattr(settings, "DEMO_EMAIL", "")
    assert person.get("/me").json()["demo"] is False
