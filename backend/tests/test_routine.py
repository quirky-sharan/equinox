"""Reminders, lab tests and visits: each person's own lists."""
from datetime import date, timedelta

import pytest

TODAY = date.today().isoformat()
PILL = {"medicine": "Vitamin D", "note": "after food", "times": ["20:00", "08:00", "08:00"], "days": [], "starts_on": TODAY}


@pytest.fixture
def other(anyone):
    p = anyone(uid="u2", email="b@example.com")
    p.onboard()
    return p


def test_reminders_can_be_kept_and_ticked(person, other):
    [r] = person.post("/reminders", json=PILL).json()
    assert r["times"] == ["08:00", "20:00"] and r["taken"] == []
    tick = {"date": TODAY, "time": "08:00", "taken": True}
    person.post(f"/reminders/{r['id']}/doses", json=tick)
    assert person.post(f"/reminders/{r['id']}/doses", json=tick).json()[0]["taken"] == [f"{TODAY} 08:00"]
    assert person.post(f"/reminders/{r['id']}/doses", json={**tick, "taken": False}).json()[0]["taken"] == []
    assert person.post(f"/reminders/{r['id']}/doses", json={**tick, "time": "09:00"}).status_code == 422
    old = (date.today() - timedelta(days=30)).isoformat()
    assert person.post(f"/reminders/{r['id']}/doses", json={**tick, "date": old}).status_code == 422

    assert other.get("/reminders").json() == []
    assert other.post(f"/reminders/{r['id']}/doses", json=tick).status_code == 404
    assert other.delete(f"/reminders/{r['id']}").status_code == 404
    assert person.put(f"/reminders/{r['id']}", json={**PILL, "days": [0, 0, 3]}).json()[0]["days"] == [0, 3]
    assert person.delete(f"/reminders/{r['id']}").json() == []


@pytest.mark.parametrize("bad", [{"times": []}, {"times": ["25:00"]}, {"days": [7]}, {"medicine": " "}, {"starts_on": "2026-13-01"},
                                 {"ends_on": "2020-01-01"}, {"times": [f"0{i}:00" for i in range(7)]}])
def test_impossible_reminders_are_refused(person, bad):
    assert person.post("/reminders", json={**PILL, **bad}).status_code == 422


def test_lab_tests(person, other):
    data = person.get("/tests").json()
    assert data["mine"] == [] and len(data["catalogue"]) > 30 and data["places"]
    [t] = person.post("/tests", json={"test_id": "cbc"}).json()
    assert "CBC" in t["name"] and t["status"] == "planned" and t["prep"]
    assert len(person.post("/tests", json={"test_id": "cbc"}).json()) == 1  # not twice
    assert person.post("/tests", json={"test_id": "nope"}).status_code == 422
    done = person.patch(f"/tests/{t['id']}", json={"status": "done", "date": TODAY, "result": "Hb 13.2"}).json()[0]
    assert (done["status"], done["date"], done["result"]) == ("done", TODAY, "Hb 13.2")
    assert person.patch(f"/tests/{t['id']}", json={"date": ""}).json()[0]["date"] is None
    assert other.patch(f"/tests/{t['id']}", json={"status": "booked"}).status_code == 404
    assert other.delete(f"/tests/{t['id']}").status_code == 404


def test_visits(person, other):
    body = {"doctor": "Dr Mehta", "specialty": "Cardiologist", "phone": "+91 1", "date": TODAY, "time": "10:30"}
    [v] = person.post("/visits", json=body).json()
    assert v["status"] == "planned" and v["time"] == "10:30"
    assert person.post(f"/visits/{v['id']}/status", json={"status": "done"}).json()[0]["status"] == "done"
    assert person.put(f"/visits/{v['id']}", json={**body, "time": ""}).json()[0]["time"] == ""
    assert person.post("/visits", json={**body, "assessment_id": "someone-elses"}).status_code == 404
    assert other.get("/visits").json() == [] and other.delete(f"/visits/{v['id']}").status_code == 404


def test_export_has_it_all_and_delete_removes_it_all(person):
    from sqlalchemy import text

    from backend.db import SessionLocal
    [r] = person.post("/reminders", json=PILL).json()
    person.post(f"/reminders/{r['id']}/doses", json={"date": TODAY, "time": "08:00", "taken": True})
    person.post("/tests", json={"name": "A test my doctor named"})
    person.post("/visits", json={"doctor": "Dr Mehta", "date": TODAY})
    person.post("/family/invites", json={"email": "mum@example.com", "relation": "Mother"})
    data = person.get("/me/export").json()
    assert data["reminders"][0]["taken"] and data["lab_tests"] and data["visits"] and data["family"][0]["email"] == "mum@example.com"
    assert person.delete("/me").status_code in (200, 204)
    with SessionLocal() as db:
        for table in ("users", "reminders", "doses", "lab_tests", "visits", "family_links"):
            assert db.scalar(text(f"SELECT count(*) FROM {table}")) == 0, table
