"""AI booking calls through Vapi: placing them, and making sure a result always comes back.

A result can arrive two ways: Vapi's webhook, or us asking Vapi whenever someone looks at the appointment.
Both end in apply(), so the answer is saved even if the page was closed or the webhook never came.
"""
import logging
from datetime import timedelta, timezone

import httpx
from sqlalchemy.orm import Session

from .ai import engine
from .ai.llm import ModelsUnavailable
from .config import Clinic, settings
from .models import Appointment, now

log = logging.getLogger("pulse.calls")
_API = "https://api.vapi.ai"
OPEN = {"calling", "in_progress", "processing"}
_NO_ANSWER = {"customer-did-not-answer", "customer-busy", "voicemail", "silence-timed-out"}
_TRANSCRIPT_WAIT = timedelta(seconds=90)  # Vapi publishes the transcript a little after the call ends
_LOST_AFTER = timedelta(minutes=15)


class CallError(Exception):
    """Carries a message that is safe to show to the person."""


def _client() -> httpx.Client:
    return httpx.Client(base_url=_API, timeout=20, headers={"Authorization": f"Bearer {settings.VAPI_API_KEY}"})


def _assistant(clinic: Clinic, a: Appointment) -> dict:
    prompt = f"""You are an AI assistant phoning a clinic to book an appointment for a patient.

Clinic: {clinic.name}
Doctor or specialty wanted: {clinic.specialty}
Patient name: {a.patient_name}
Reason for visit: {a.reason or "general consultation"}
Preferred times: {a.preferred_times or "any time in the next few days"}

- You already said you are an AI assistant. If asked, confirm it honestly. Never claim to be human or a doctor.
- Ask for an appointment that fits the preferred times. If none fits, take the nearest one offered.
- Before ending, repeat the full date and time and get a clear yes.
- Ask whether the patient should bring anything.
- Share only the details above. If asked for anything else, say the patient will provide it at the clinic.
- If they cannot book by phone, thank them and end the call. Never argue or press.
- If this is an emergency line, apologise and hang up at once.
Keep it polite, brief and under two minutes."""
    assistant = {
        "name": "Pulse booking assistant",
        "firstMessage": f"Hello, this is an AI assistant calling from Pulse on behalf of {a.patient_name}. "
                        f"I'd like to book an appointment at {clinic.name}. Is this a good time?",
        "model": {"provider": "openai", "model": "gpt-4o-mini", "temperature": 0.3, "maxTokens": 250,
                  "messages": [{"role": "system", "content": prompt}]},
        "voice": {"provider": "azure", "voiceId": "emma"},
        "endCallFunctionEnabled": True,
        "maxDurationSeconds": 240,
        "artifactPlan": {"recordingEnabled": False},
        "serverMessages": ["end-of-call-report", "status-update"],
    }
    if settings.PUBLIC_URL and settings.VAPI_WEBHOOK_SECRET:
        assistant["server"] = {
            "url": f"{settings.PUBLIC_URL.rstrip('/')}/api/appointments/webhook",
            "headers": {"X-Pulse-Webhook-Secret": settings.VAPI_WEBHOOK_SECRET},
        }
    return assistant


def place(clinic: Clinic, appointment: Appointment) -> None:
    """Start the call. On failure the appointment is marked failed with the reason."""
    try:
        if not (settings.VAPI_API_KEY and settings.VAPI_PHONE_NUMBER_ID):
            raise CallError("AI calls aren't set up yet.")
        with _client() as client:
            response = client.post("/call", json={
                "phoneNumberId": settings.VAPI_PHONE_NUMBER_ID,
                "customer": {"number": clinic.phone},
                "assistant": _assistant(clinic, appointment),
            })
        if response.status_code not in (200, 201):
            log.warning("vapi refused a call: %s", response.status_code)
            raise CallError("The calling service refused this call. Please phone the clinic yourself.")
        appointment.provider_call_id = response.json()["id"]
    except httpx.HTTPError:
        _finish(appointment, "failed", "We couldn't reach the calling service. Please phone the clinic yourself.")
    except CallError as error:
        _finish(appointment, "failed", str(error))


def _finish(a: Appointment, status: str, summary: str) -> None:
    a.status, a.summary, a.ended_at = status, summary, a.ended_at or now()


def refresh(db: Session, a: Appointment) -> None:
    """Ask Vapi how an unfinished call is going."""
    if a.status not in OPEN or not a.provider_call_id:
        return
    try:
        with _client() as client:
            response = client.get(f"/call/{a.provider_call_id}")
        response.raise_for_status()
        apply(db, a, response.json())
    except httpx.HTTPError as error:
        log.warning("could not refresh a call: %s", type(error).__name__)
        _give_up_if_lost(db, a)


def _age(a: Appointment):
    created = a.created_at if a.created_at.tzinfo else a.created_at.replace(tzinfo=timezone.utc)  # SQLite drops the zone
    return now() - created


def _give_up_if_lost(db: Session, a: Appointment) -> None:
    if _age(a) > _LOST_AFTER:
        _finish(a, "failed", "We lost track of this call. Please phone the clinic to check.")
        db.commit()


def apply(db: Session, a: Appointment, call: dict) -> None:
    """Move an appointment forward from Vapi's view of the call. Safe to repeat."""
    if a.status not in OPEN:
        return
    status = call.get("status")
    if status != "ended":
        a.status = "in_progress" if status in ("in-progress", "forwarding") else a.status
        db.commit()
        _give_up_if_lost(db, a)
        return

    reason = (call.get("endedReason") or "").lower()
    transcript = ((call.get("artifact") or {}).get("transcript") or call.get("transcript") or "").strip()
    if a.ended_at is None:
        a.ended_at = now()
    ended = a.ended_at if a.ended_at.tzinfo else a.ended_at.replace(tzinfo=timezone.utc)

    if reason in _NO_ANSWER:
        _finish(a, "no_answer", "Nobody picked up, so nothing is booked. You can try again or phone the clinic yourself.")
    elif transcript:
        a.transcript = transcript[:20000]
        _read(a)
    elif "error" in reason or "failed" in reason:
        _finish(a, "failed", "The call couldn't be connected, so nothing is booked.")
    elif now() - ended > _TRANSCRIPT_WAIT:
        _finish(a, "not_confirmed", "The call ended but no conversation was recorded. Please phone the clinic to check.")
    else:
        a.status = "processing"
    db.commit()


def _read(a: Appointment) -> None:
    try:
        outcome = engine.read_call(a.transcript, f"{a.created_at:%A, %d %B %Y}")
    except ModelsUnavailable:
        _finish(a, "not_confirmed", "The call is finished, but we couldn't read the result automatically. "
                                    "Please check the transcript below or phone the clinic.")
        return
    a.date_text, a.time_text = outcome.date[:100] or None, outcome.time[:100] or None
    a.notes = outcome.notes[:1000] or None
    _finish(a, "confirmed" if outcome.confirmed else "not_confirmed", outcome.summary[:1000])
