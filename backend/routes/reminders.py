"""Medicine reminders people set for themselves. The alarms live in their phone's calendar; Pulse keeps the list and the
ticks. It never suggests a medicine, a dose or a time."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, field_validator, model_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Dose, Reminder, User, now
from ..schemas import Clock, Date, Strict, text
from ..security import consented_user, rate_limit

router = APIRouter(prefix="/reminders", tags=["reminders"])
MAX = 30


class ReminderIn(Strict):
    medicine: text(80, 1)
    note: text(160) = ""
    times: list[Clock] = Field(min_length=1, max_length=6)
    days: list[int] = Field(default=[], max_length=7)
    starts_on: Date
    ends_on: Date | None = None

    @field_validator("times")
    @classmethod
    def _in_order(cls, times):
        return sorted(set(times))

    @field_validator("days")
    @classmethod
    def _real_days(cls, days):
        if any(not 0 <= d <= 6 for d in days):
            raise ValueError("choose days of the week")
        days = sorted(set(days))
        return [] if len(days) == 7 else days

    @model_validator(mode="after")
    def _ends_later(self):
        if self.ends_on and self.ends_on < self.starts_on:
            raise ValueError("the last day can't be before the first")
        return self


class DoseIn(Strict):
    date: Date
    time: Clock
    taken: bool


def describe(db: Session, user_id: str, days: int = 7) -> list[dict]:
    """Every reminder with the doses ticked off lately. Dates are the person's own calendar, so allow for time zones."""
    since = (now().date() - timedelta(days=days)).isoformat()
    rows = db.scalars(select(Reminder).where(Reminder.user_id == user_id).order_by(Reminder.created_at)).all()
    taken: dict[str, list] = {}
    for dose in db.scalars(select(Dose).join(Reminder, Reminder.id == Dose.reminder_id)
                           .where(Reminder.user_id == user_id, Dose.date >= since)):
        taken.setdefault(dose.reminder_id, []).append(f"{dose.date} {dose.time}")
    return [{"id": r.id, "medicine": r.medicine, "note": r.note, "times": r.times, "days": r.days, "starts_on": r.starts_on,
             "ends_on": r.ends_on, "taken": sorted(taken.get(r.id, []))} for r in rows]


def _own(db: Session, user: User, reminder_id: str) -> Reminder:
    found = db.scalar(select(Reminder).where(Reminder.id == reminder_id, Reminder.user_id == user.id))
    if not found:
        raise HTTPException(404, "We couldn't find that reminder.")
    return found


@router.get("")
def list_all(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    return describe(db, user.id)


@router.post("", status_code=201)
def add(body: ReminderIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"reminder:{user.id}", 60, 3600)
    if db.scalar(select(func.count(Reminder.id)).where(Reminder.user_id == user.id)) >= MAX:
        raise HTTPException(409, f"You can keep up to {MAX} reminders. Delete one you no longer need first.")
    db.add(Reminder(user_id=user.id, **body.model_dump()))
    db.commit()
    return describe(db, user.id)


@router.put("/{reminder_id}")
def change(reminder_id: str, body: ReminderIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    reminder = _own(db, user, reminder_id)
    for field, value in body.model_dump().items():
        setattr(reminder, field, value)
    db.commit()
    return describe(db, user.id)


@router.delete("/{reminder_id}")
def remove(reminder_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, reminder_id))
    db.commit()
    return describe(db, user.id)


@router.post("/{reminder_id}/doses")
def tick(reminder_id: str, body: DoseIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    reminder = _own(db, user, reminder_id)
    if body.time not in reminder.times:
        raise HTTPException(422, "That time isn't part of this reminder.")
    try:
        distance = abs((date.fromisoformat(body.date) - now().date()).days)
    except ValueError:
        raise HTTPException(422, "That isn't a real date.")
    if distance > 7:
        raise HTTPException(422, "You can only tick off doses from the last few days.")
    dose = db.scalar(select(Dose).where(Dose.reminder_id == reminder.id, Dose.date == body.date, Dose.time == body.time))
    if body.taken and not dose:
        db.add(Dose(reminder_id=reminder.id, date=body.date, time=body.time))
    elif dose and not body.taken:
        db.delete(dose)
    try:
        db.commit()
    except IntegrityError:  # ticked twice at once
        db.rollback()
    return describe(db, user.id)
