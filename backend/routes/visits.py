"""Appointments people arrange themselves, by phone or on a booking site. Pulse keeps them; it does not make them."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Assessment, User, Visit
from ..schemas import Clock, Date, Strict, text
from ..security import consented_user, rate_limit

router = APIRouter(prefix="/visits", tags=["visits"])
MAX = 200


class VisitIn(Strict):
    doctor: text(160, 1)
    specialty: text(80) = ""
    phone: text(40) = ""
    address: text(300) = ""
    date: Date
    time: Clock | Literal[""] = ""
    note: text(300) = ""
    assessment_id: text(36) | None = None


class VisitStatus(Strict):
    status: Literal["planned", "done", "cancelled"]


def describe(v: Visit) -> dict:
    return {k: getattr(v, k) for k in ("id", "doctor", "specialty", "phone", "address", "date", "time", "note", "status",
                                       "assessment_id")}


def list_for(db: Session, user_id: str) -> list[dict]:
    rows = db.scalars(select(Visit).where(Visit.user_id == user_id).order_by(Visit.date.desc(), Visit.time.desc()))
    return [describe(v) for v in rows]


def _own(db: Session, user: User, visit_id: str) -> Visit:
    found = db.scalar(select(Visit).where(Visit.id == visit_id, Visit.user_id == user.id))
    if not found:
        raise HTTPException(404, "We couldn't find that appointment.")
    return found


def _check(db: Session, user: User, assessment_id: str | None) -> None:
    if assessment_id and not db.scalar(select(Assessment.id).where(
            Assessment.id == assessment_id, Assessment.user_id == user.id)):
        raise HTTPException(404, "We couldn't find that check.")


@router.get("")
def list_all(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    return list_for(db, user.id)


@router.post("", status_code=201)
def add(body: VisitIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"visit:{user.id}", 40, 3600)
    _check(db, user, body.assessment_id)
    if db.scalar(select(func.count(Visit.id)).where(Visit.user_id == user.id)) >= MAX:
        raise HTTPException(409, "Your list is full. Delete some old appointments first.")
    db.add(Visit(user_id=user.id, **body.model_dump()))
    db.commit()
    return list_for(db, user.id)


@router.put("/{visit_id}")
def change(visit_id: str, body: VisitIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    visit = _own(db, user, visit_id)
    _check(db, user, body.assessment_id)
    for field, value in body.model_dump().items():
        setattr(visit, field, value)
    db.commit()
    return list_for(db, user.id)


@router.post("/{visit_id}/status")
def mark(visit_id: str, body: VisitStatus, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    _own(db, user, visit_id).status = body.status
    db.commit()
    return list_for(db, user.id)


@router.delete("/{visit_id}")
def remove(visit_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, visit_id))
    db.commit()
    return list_for(db, user.id)
