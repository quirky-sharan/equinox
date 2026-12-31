"""The signed-in person: onboarding, profile, consent, data export and account deletion."""
from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import legal
from ..config import settings
from ..countries import help_lines
from ..db import get_db
from ..demo import is_demo, own_account, prepare
from ..models import Appointment, Assessment, Consent, User
from ..schemas import AppointmentOut, MeUpdate, Onboarding, Strict, text
from ..security import consented_user, current_user, prove_human, rate_limit
from . import family, labs, reminders, visits

router = APIRouter(prefix="/me", tags=["me"])


def describe(db: Session, user: User) -> dict:
    return {
        "id": user.id, "email": user.email, "phone": user.phone, "two_step": bool(user.totp_secret), "name": user.name, "country": user.country,
        "birth_year": user.birth_year, "profile": user.profile or {}, "training_opt_in": user.training_opt_in,
        "needs_consent": not legal.has_accepted(db, user), "legal_version": legal.LEGAL_VERSION,
        "help": help_lines(user.country),
        "can_use_ai_calls": bool(settings.clinics) and user.email.lower() in settings.call_users and user.email_confirmed,
        "email_confirmed": user.email_confirmed, "demo": is_demo(user),
    }


@router.get("")
def me(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if is_demo(user):
        prepare(db, user)
    return describe(db, user)


@router.post("/onboarding")
def onboard(body: Onboarding, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.name, user.country, user.birth_year = body.name, body.country, body.birth_year
    user.training_opt_in = body.training and not is_demo(user)
    legal.record(db, user, {**{k: True for k in legal.REQUIRED}, "training": user.training_opt_in})
    db.commit()
    return describe(db, user)


@router.patch("")
def update(body: MeUpdate, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if is_demo(user):
        changes.pop("training_opt_in", None)  # made-up answers are no use for training
    # Moving to a country where training must be opted into resets a choice that was only on by default.
    if (changes.get("country") and not legal.training_default(changes["country"])
            and legal.training_default(user.country) and "training_opt_in" not in changes):
        changes["training_opt_in"] = False
    if "training_opt_in" in changes and changes["training_opt_in"] != user.training_opt_in:
        legal.record(db, user, {"training": changes["training_opt_in"]})
        if not changes["training_opt_in"]:  # turning it off also withdraws past assessments
            db.query(Assessment).filter_by(user_id=user.id).update({"training_ok": False})
    for field, value in changes.items():
        setattr(user, field, value)
    db.commit()
    return describe(db, user)


class HumanToken(Strict):
    token: text(3000, 1)


@router.post("/human")
def human(body: HumanToken, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """The answer from the bot check (Cloudflare Turnstile)."""
    rate_limit(db, f"human:{user.id}", 20, 3600)
    prove_human(db, user, body.token)
    return {"ok": True}


@router.get("/export")
def export(response: Response, user: User = Depends(current_user), db: Session = Depends(get_db)):
    rate_limit(db, f"export:{user.id}", 5, 3600)
    response.headers["Content-Disposition"] = 'attachment; filename="pulse-my-data.json"'
    assessments = db.scalars(select(Assessment).where(Assessment.user_id == user.id)).all()
    return {
        "account": {k: v for k, v in describe(db, user).items() if k in
                    ("email", "phone", "name", "country", "birth_year", "profile", "training_opt_in")},
        "consents": [{"kind": c.kind, "version": c.version, "granted": c.granted, "at": c.created_at}
                     for c in db.scalars(select(Consent).where(Consent.user_id == user.id))],
        "assessments": [{"id": a.id, "at": a.created_at, "status": a.status, "result": a.result, "rating": a.rating,
                         "report_answers": (a.report or {}).get("answers", []), "rating_text": a.rating_text,
                         "messages": [{"role": m.role, "content": m.content} for m in a.messages]}
                        for a in assessments],
        "appointments": [AppointmentOut.model_validate(a) for a in
                         db.scalars(select(Appointment).where(Appointment.user_id == user.id))],
        "visits": visits.list_for(db, user.id), "lab_tests": labs.list_for(db, user.id),
        "reminders": reminders.describe(db, user.id, days=36500),
        "family": [{k: d[k] for k in ("name", "email", "relation", "status", "i_share", "since")} for d in family.list_all(user, db)],
    }


@router.delete("", status_code=204)
def delete_account(user: User = Depends(own_account), db: Session = Depends(get_db)):
    """Everything linked to the person goes with them (ON DELETE CASCADE)."""
    db.delete(user)
    db.commit()
