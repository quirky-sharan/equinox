"""The bug that started this: an AI call must always report back."""
from datetime import timedelta

import httpx
import pytest

from backend import calls
from backend.db import SessionLocal
from backend.models import Appointment, now

BODY = {"clinic_id": "demo", "patient_name": "Asha", "reason": "headache", "preferred_times": "mornings", "consent": True}


@pytest.fixture
def vapi(monkeypatch):
    class Vapi:
        call = {"id": "c1", "status": "queued"}
        created = 201
        sent: list = []

    fake = Vapi()
    fake.sent = []

    def handle(request):
        if request.method == "POST":
            fake.sent.append(__import__("json").loads(request.content))
            return httpx.Response(fake.created, json=fake.call)
        return httpx.Response(200, json=fake.call)

    monkeypatch.setattr(calls, "_client", lambda: httpx.Client(transport=httpx.MockTransport(handle), base_url="https://x"))
    return fake


@pytest.fixture
def caller(anyone):
    p = anyone(uid="c", email="caller@example.com")
    p.onboard()
    return p


def ended(reason="assistant-ended-call", transcript="AI: Hello\nUser: Monday 10:30 is fine"):
    return {"id": "c1", "status": "ended", "endedReason": reason, "artifact": {"transcript": transcript}}


def hook(client, message, secret="hook-secret"):
    return client.post("/api/appointments/webhook", json={"message": message}, headers={"X-Pulse-Webhook-Secret": secret})


def test_booking_comes_back_after_the_late_transcript(caller, vapi, ai):
    a = caller.post("/appointments/calls", json=BODY).json()
    assert a["status"] == "calling"
    get = lambda: caller.get(f"/appointments/{a['id']}").json()  # noqa: E731
    vapi.call = {"id": "c1", "status": "in-progress"}
    assert get()["status"] == "in_progress"
    vapi.call = ended(transcript="")            # the call is over but the transcript isn't ready: keep waiting
    assert get()["status"] == "processing"
    vapi.call = ended()
    done = get()
    assert (done["status"], done["date_text"], done["time_text"]) == ("confirmed", "Monday, 5 January 2027", "10:30 AM")
    assert caller.get("/appointments").json()[0]["status"] == "confirmed"  # still there after leaving the page


def test_webhook_saves_result_with_nobody_watching(_app, caller, vapi, ai):
    a = caller.post("/appointments/calls", json=BODY).json()
    report = {"type": "end-of-call-report", "call": {"id": "c1"}, "endedReason": "customer-ended-call",
              "artifact": {"transcript": "..."}}
    assert hook(_app, report, "wrong").status_code == 401
    assert hook(_app, report).status_code == 200
    with SessionLocal() as db:
        assert db.get(Appointment, a["id"]).status == "confirmed"


@pytest.mark.parametrize("reason,transcript,status", [
    ("customer-did-not-answer", "", "no_answer"), ("customer-busy", "", "no_answer"), ("voicemail", "AI: hi", "no_answer"),
    ("call.start.error-get-transport", "", "failed"),
])
def test_unsuccessful_calls_say_so(caller, vapi, ai, reason, transcript, status):
    a = caller.post("/appointments/calls", json=BODY).json()
    vapi.call = ended(reason, transcript)
    got = caller.get(f"/appointments/{a['id']}").json()
    assert got["status"] == status and got["summary"]


def test_vague_answer_is_not_a_booking(caller, vapi, ai):
    ai.call.time = ""
    a = caller.post("/appointments/calls", json=BODY).json()
    vapi.call = ended()
    assert caller.get(f"/appointments/{a['id']}").json()["status"] == "not_confirmed"


def test_transcript_is_kept_when_ai_is_down(caller, vapi, ai):
    ai.down = True
    a = caller.post("/appointments/calls", json=BODY).json()
    vapi.call = ended()
    got = caller.get(f"/appointments/{a['id']}").json()
    assert got["status"] == "not_confirmed" and "Monday" in got["transcript"]


def test_lost_call_does_not_spin_forever(caller, vapi, ai):
    a = caller.post("/appointments/calls", json=BODY).json()
    with SessionLocal() as db:
        db.get(Appointment, a["id"]).created_at = now() - timedelta(hours=1)
        db.commit()
    assert caller.get(f"/appointments/{a['id']}").json()["status"] == "failed"


def test_times_carry_their_zone(caller, vapi):
    a = caller.post("/appointments/calls", json=BODY).json()
    assert caller.get(f"/appointments/{a['id']}").json()["created_at"].endswith(("Z", "+00:00"))


def test_refused_call_is_reported(caller, vapi):
    vapi.created = 400
    assert caller.post("/appointments/calls", json=BODY).json()["status"] == "failed"


def test_only_approved_people_and_numbers(person, caller, vapi):
    assert person.post("/appointments/calls", json=BODY).status_code == 403
    assert caller.post("/appointments/calls", json={**BODY, "clinic_id": "+911234567890"}).status_code == 404
    assert caller.post("/appointments/calls", json={**BODY, "doctor_phone": "+911234567890"}).status_code == 422
    assert caller.post("/appointments/calls", json={**BODY, "consent": False}).status_code == 422
    assert vapi.sent == []


def test_assistant_is_honest_and_does_not_record(caller, vapi):
    caller.post("/appointments/calls", json=BODY)
    sent = vapi.sent[0]
    assert "AI assistant" in sent["assistant"]["firstMessage"]
    assert sent["assistant"]["artifactPlan"]["recordingEnabled"] is False
    assert sent["customer"]["number"] == "+910000000000"


def test_one_call_at_a_time(caller, vapi):
    caller.post("/appointments/calls", json=BODY)
    assert caller.post("/appointments/calls", json=BODY).status_code == 409
