"""Family sharing: who can connect, and exactly what each side can see."""
from datetime import timedelta

import pytest
from sqlalchemy import update

from backend.db import SessionLocal
from backend.models import FamilyLink, now

from .test_api import complete

NOTHING = {"profile": False, "checks": False, "medicines": False, "tests": False, "visits": False}


@pytest.fixture
def mum(anyone):
    p = anyone(uid="mum", email="Mum@example.com", name="Mum")
    p.onboard(name="Mum")
    return p


@pytest.fixture
def stranger(anyone):
    p = anyone(uid="s", email="s@example.com")
    p.onboard()
    return p


def invite(p, **more):
    r = p.post("/family/invites", json={"email": "mum@example.com", "relation": "Mother", **more})
    assert r.status_code == 201, r.text
    return r.json()["code"]


def connect(person, mum, **mine):
    code = invite(person)
    r = mum.post("/family/invites/accept", json={"code": code, "relation": "Child", **mine})
    assert r.status_code == 200, r.text
    return r.json()[0]["id"]


def test_the_code_works_only_for_the_invited_email_and_once(person, mum, stranger):
    code = invite(person)
    assert stranger.post("/family/invites/look", json={"code": code}).status_code == 404
    assert stranger.post("/family/invites/accept", json={"code": code, "relation": "x"}).status_code == 404
    assert mum.post("/family/invites/accept", json={"code": "AAAA-AAAA", "relation": "x"}).status_code == 404
    seen = mum.post("/family/invites/look", json={"code": code.lower().replace("-", " ")}).json()
    assert seen["name"] == "Asha" and seen["calls_you"] == "Mother"
    assert mum.get("/family").json() == []  # looking agrees to nothing
    assert mum.post("/family/invites/accept", json={"code": code, "relation": "Child"}).json()[0]["status"] == "active"
    assert mum.post("/family/invites/accept", json={"code": code, "relation": "Child"}).status_code == 404


def test_codes_expire_and_a_new_one_replaces_the_old(person, mum):
    old, new = invite(person), invite(person)
    assert mum.post("/family/invites/look", json={"code": old}).status_code == 404
    with SessionLocal() as db:
        db.execute(update(FamilyLink).values(expires_at=now() - timedelta(minutes=1)))
        db.commit()
    assert mum.post("/family/invites/look", json={"code": new}).status_code == 404


def test_guessing_is_stopped(mum):
    codes = [mum.post("/family/invites/look", json={"code": f"AAAA-AAA{i % 9 + 1}"}).status_code for i in range(12)]
    assert codes[-1] == 429


def test_the_code_is_not_stored(person):
    code = invite(person)
    with SessionLocal() as db:
        assert code.replace("-", "") not in str(db.query(FamilyLink).one().__dict__)


def test_nothing_is_visible_before_they_accept(person, mum):
    invite(person)
    link = person.get("/family").json()[0]
    assert link["status"] == "pending" and link["name"] == ""
    assert person.get(f"/family/{link['id']}/overview").status_code == 409
    assert mum.get(f"/family/{link['id']}/overview").status_code == 404
    assert person.post("/family/invites", json={"email": "a@example.com", "relation": "me"}).status_code == 422


def test_both_see_what_the_other_shares(person, mum, stranger, ai):
    aid, _ = complete(mum)
    mum.post("/tests", json={"test_id": "cbc"})
    mum.patch("/me", json={"profile": {"allergies": "Penicillin"}})
    link = connect(person, mum)
    seen = person.get(f"/family/{link}/overview").json()
    assert seen["name"] == "Mum" and seen["profile"]["allergies"] == "Penicillin"
    assert [c["id"] for c in seen["checks"]] == [aid] and seen["tests"] and seen["medicines"] == [] and seen["visits"] == []
    check = person.get(f"/family/{link}/checks/{aid}").json()
    assert check["result"]["headline"] and check["person"]["name"] == "Mum"
    assert mum.get(f"/family/{link}/overview").json()["name"] == "Asha"
    # read only, and only through the connection
    assert person.get(f"/assessments/{aid}").status_code == 404
    assert person.delete(f"/assessments/{aid}").status_code == 404
    assert stranger.get(f"/family/{link}/overview").status_code == 404
    assert stranger.get(f"/family/{link}/checks/{aid}").status_code == 404
    assert stranger.delete(f"/family/{link}").status_code == 404


def test_each_side_controls_only_its_own_sharing(person, mum, ai):
    aid, _ = complete(mum)
    link = connect(person, mum)
    person.patch(f"/family/{link}", json={"shares": NOTHING})  # Asha's side only
    assert "profile" not in mum.get(f"/family/{link}/overview").json()
    assert "profile" in person.get(f"/family/{link}/overview").json()

    mum.patch(f"/family/{link}", json={"shares": {**NOTHING, "checks": True}})
    seen = person.get(f"/family/{link}/overview").json()
    assert set(seen) == {"name", "shares", "checks"}
    check = person.get(f"/family/{link}/checks/{aid}").json()
    assert check["person"]["profile"] == {} and check["person"]["birth_year"] is None
    mum.patch(f"/family/{link}", json={"shares": NOTHING})
    assert person.get(f"/family/{link}/checks/{aid}").status_code == 404


def test_one_check_can_be_hidden(person, mum, ai):
    aid, _ = complete(mum)
    link = connect(person, mum)
    assert mum.post(f"/assessments/{aid}/private", json={"private": True}).json() == {"private": True}
    assert person.get(f"/family/{link}/overview").json()["checks"] == []
    assert person.get(f"/family/{link}/checks/{aid}").status_code == 404
    assert person.post(f"/assessments/{aid}/private", json={"private": False}).status_code == 404


def test_either_side_can_leave(person, mum):
    link = connect(person, mum)
    assert mum.delete(f"/family/{link}").json() == []
    assert person.get("/family").json() == [] and person.get(f"/family/{link}/overview").status_code == 404


def test_deleting_an_account_ends_the_connection(person, mum):
    connect(person, mum)
    mum.delete("/me")
    assert person.get("/family").json() == []
