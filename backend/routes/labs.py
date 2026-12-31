"""Lab tests: the catalogue, where to book them, and the person's own list with results."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..ai import labtests
from ..db import get_db
from ..models import Assessment, LabTest, User
from ..schemas import Date, Strict, text
from ..security import consented_user, rate_limit

router = APIRouter(prefix="/tests", tags=["tests"])
MAX, MAX_SUGGESTED = 100, 8


class TestIn(Strict):
    test_id: text(40) | None = None
    name: text(120) = ""
    assessment_id: text(36) | None = None


class TestUpdate(Strict):
    status: Literal["planned", "booked", "done"] | None = None
    date: Date | Literal[""] | None = None
    result: text(1000) | None = None


def describe(test: LabTest) -> dict:
    known = labtests.get(test.test_id or "")
    return {"id": test.id, "test_id": test.test_id, "name": test.name, "status": test.status, "date": test.date,
            "result": test.result, "assessment_id": test.assessment_id, "created_at": test.created_at,
            "prep": known["prep"] if known else ""}


def list_for(db: Session, user_id: str) -> list[dict]:
    rows = db.scalars(select(LabTest).where(LabTest.user_id == user_id).order_by(LabTest.created_at.desc()))
    return [describe(t) for t in rows]


def _own(db: Session, user: User, test_id: str) -> LabTest:
    found = db.scalar(select(LabTest).where(LabTest.id == test_id, LabTest.user_id == user.id))
    if not found:
        raise HTTPException(404, "We couldn't find that test.")
    return found


def suggested(db: Session, user: User) -> list[dict]:
    """Tests that fit the person's recent checks and that they haven't put on their list since."""
    checks = db.scalars(select(Assessment).where(Assessment.user_id == user.id, Assessment.status == "completed")
                        .order_by(Assessment.created_at.desc()).limit(10)).all()
    mine = db.scalars(select(LabTest).where(LabTest.user_id == user.id, LabTest.test_id.is_not(None))).all()
    found: dict[str, dict] = {}
    for check in checks:
        for test in labtests.for_result(check.result or {}):
            handled = any(t.test_id == test["id"] and (t.status != "done" or t.created_at >= check.created_at) for t in mine)
            if not handled and test["id"] not in found:
                found[test["id"]] = {**test, "assessment_id": check.id, "headline": check.headline, "checked_at": check.created_at}
    return list(found.values())[:MAX_SUGGESTED]


@router.get("")
def everything(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    return {"mine": list_for(db, user.id), "suggested": suggested(db, user), "catalogue": labtests.catalogue(), "places": labtests.places(user.country)}


@router.post("", status_code=201)
def add(body: TestIn, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"lab:{user.id}", 60, 3600)
    known = labtests.get(body.test_id or "")
    name = known["name"] if known else body.name
    if not name:
        raise HTTPException(422, "Please name the test.")
    if db.scalar(select(func.count(LabTest.id)).where(LabTest.user_id == user.id)) >= MAX:
        raise HTTPException(409, "Your list is full. Delete some old tests first.")
    if body.assessment_id and not db.scalar(select(Assessment.id).where(
            Assessment.id == body.assessment_id, Assessment.user_id == user.id)):
        raise HTTPException(404, "We couldn't find that check.")
    already = known and db.scalar(select(LabTest).where(
        LabTest.user_id == user.id, LabTest.test_id == body.test_id, LabTest.status != "done"))
    if not already:
        db.add(LabTest(user_id=user.id, test_id=known["id"] if known else None, name=name, assessment_id=body.assessment_id))
        db.commit()
    return list_for(db, user.id)


@router.patch("/{test_id}")
def change(test_id: str, body: TestUpdate, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    test = _own(db, user, test_id)
    for field, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(test, field, (value or None) if field == "date" else value)
    db.commit()
    return list_for(db, user.id)


@router.delete("/{test_id}")
def remove(test_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, test_id))
    db.commit()
    return list_for(db, user.id)
