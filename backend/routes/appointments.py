import secrets

from fastapi import APIRouter, Body, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import calls
from ..config import settings
from ..db import get_db
from ..models import Appointment, User
from ..schemas import AppointmentOut, CallRequest
from ..security import consented_user, rate_limit

router = APIRouter(prefix="/appointments", tags=["appointments"])


def _caller(user: User = Depends(consented_user)) -> User:
    """AI calls are limited to people on the approved list."""
    if user.email.lower() not in settings.call_users or not user.email_confirmed:
        raise HTTPException(403, "AI calls aren't available for your account. You can phone the clinic yourself.")
    return user


def _own(db: Session, user: User, appointment_id: str) -> Appointment:
    found = db.scalar(select(Appointment).where(Appointment.id == appointment_id, Appointment.user_id == user.id))
    if not found:
        raise HTTPException(404, "We couldn't find that appointment.")
    return found


@router.get("/clinics")
def clinics(_: User = Depends(_caller)):
    return list(settings.clinics.values())


@router.post("/calls", status_code=201, response_model=AppointmentOut)
def call(body: CallRequest, user: User = Depends(_caller), db: Session = Depends(get_db)):
    clinic = settings.clinics.get(body.clinic_id)  # the number always comes from the approved list, never the browser
    if not clinic:
        raise HTTPException(404, "That clinic isn't on the approved list.")
    if db.scalar(select(Appointment).where(Appointment.user_id == user.id, Appointment.status.in_(calls.OPEN))):
        raise HTTPException(409, "A call is already in progress. Please wait for it to finish.")
    rate_limit(db, f"call:{user.id}", settings.AI_CALLS_PER_USER_PER_DAY, 86400, "You've used today's AI calls.")
    appointment = Appointment(
        user_id=user.id, clinic_name=clinic.name, clinic_phone=clinic.phone, specialty=clinic.specialty,
        patient_name=body.patient_name, reason=body.reason, preferred_times=body.preferred_times,
    )
    db.add(appointment)
    db.commit()  # saved before dialling, so a call can never go unrecorded
    calls.place(clinic, appointment)
    db.commit()
    return appointment


@router.get("", response_model=list[AppointmentOut])
def list_all(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Appointment).where(Appointment.user_id == user.id)
                      .order_by(Appointment.created_at.desc()).limit(50)).all()
    for row in rows:
        calls.refresh(db, row)
    return rows


@router.get("/{appointment_id}", response_model=AppointmentOut)
def read(appointment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    appointment = _own(db, user, appointment_id)
    calls.refresh(db, appointment)
    return appointment


@router.post("/{appointment_id}/seen", status_code=204)
def mark_seen(appointment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    _own(db, user, appointment_id).seen = True
    db.commit()


@router.delete("/{appointment_id}", status_code=204)
def remove(appointment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, appointment_id))
    db.commit()


@router.post("/webhook", include_in_schema=False)
def webhook(payload: dict = Body(...), x_pulse_webhook_secret: str = Header(""), db: Session = Depends(get_db)):
    expected = settings.VAPI_WEBHOOK_SECRET
    if not expected or not secrets.compare_digest(x_pulse_webhook_secret.encode(), expected.encode()):
        raise HTTPException(401, "Unauthorized")
    message = payload.get("message") or {}
    call_id = (message.get("call") or {}).get("id")
    appointment = call_id and db.scalar(select(Appointment).where(Appointment.provider_call_id == call_id))
    if appointment:
        if message.get("type") == "end-of-call-report":
            calls.apply(db, appointment, {"status": "ended", "endedReason": message.get("endedReason"),
                                          "artifact": message.get("artifact")})
        elif message.get("type") == "status-update" and message.get("status") != "ended":
            calls.apply(db, appointment, {"status": message.get("status")})
    return {"ok": True}
