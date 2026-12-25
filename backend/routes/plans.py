"""Diet and lifestyle plans: a public library by condition, and the plan that goes with a finished check."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import plans
from ..ai.llm import ModelsUnavailable
from ..db import get_db
from ..models import Assessment, User
from ..security import consented_user, rate_limit

router = APIRouter(tags=["plans"])
_BUSY = "Pulse is very busy or has reached today's free AI limit. Please try again later."
AI_PLANS_PER_USER_PER_DAY = 3
AI_PLANS_PER_DAY = 25  # the free AI quota is shared with symptom checks, which matter more


class Condition(BaseModel):
    condition: str = Field(min_length=3, max_length=120)


def _country(request: Request, country: str) -> str | None:
    country = country or request.headers.get("x-vercel-ip-country", "").upper()
    return country if len(country) == 2 and country.isalpha() else None


@router.get("/plans")
def library():
    """Every reviewed plan. Needs no sign-in."""
    return {"plans": plans.index()}


@router.get("/plans/{plan_id}")
def plan(plan_id: str, request: Request, country: str = Query("", pattern="^([A-Z]{2})?$")):
    """One plan with everyday foods for the given country, or the visitor's own. Needs no sign-in."""
    found = plans.build(plan_id, _country(request, country))
    if not found:
        raise HTTPException(404, "We don't have a plan for that yet.")
    return found


def _ai_quota(db: Session, user: User) -> None:
    rate_limit(db, f"plan:{user.id}", AI_PLANS_PER_USER_PER_DAY, 86400,
               "You've reached today's limit for AI-written plans. Please try again tomorrow.")
    rate_limit(db, "plan:all", AI_PLANS_PER_DAY, 86400, _BUSY)


@router.post("/plans/custom")
def custom(body: Condition, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """A plan for a condition the library doesn't cover. Reviewed plans are used whenever one fits."""
    match = plans.matching(body.condition)
    if match:
        return plans.build(match[0]["id"], user.country, allergies=(user.profile or {}).get("allergies", ""))
    _ai_quota(db, user)
    db.commit()  # releases the database connection while the model thinks
    try:
        written = plans.ai_plan(body.condition, user)
    except ModelsUnavailable:
        raise HTTPException(503, _BUSY)
    if not written:
        raise HTTPException(422, "That doesn't look like a health condition we can advise on. Try its usual name.")
    return written


def _completed(db: Session, user: User, assessment_id: str) -> Assessment:
    assessment = db.scalar(select(Assessment).where(Assessment.id == assessment_id, Assessment.user_id == user.id))
    if not assessment or assessment.status != "completed" or not assessment.result:
        raise HTTPException(404, "We couldn't find that result.")
    return assessment


@router.get("/assessments/{assessment_id}/plan")
def for_check(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """The diet and lifestyle plan that fits a finished check, if the reviewed library has one."""
    assessment = _completed(db, user, assessment_id)
    found = plans.for_result(assessment.result, user)
    return {**found, "can_write": not found["plan"] and not found["ai_plan"]
            and assessment.result.get("urgency") != "emergency" and bool(assessment.result.get("possibilities"))}


@router.post("/assessments/{assessment_id}/plan")
def write_for_check(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """An AI-written plan for a result the library doesn't cover. Written once, then kept with the result."""
    assessment = _completed(db, user, assessment_id)
    found = plans.for_result(assessment.result, user)
    if found["plan"] or found["ai_plan"] or assessment.result.get("urgency") == "emergency":
        return {**found, "can_write": False}
    possibilities = assessment.result.get("possibilities") or []
    if not possibilities:
        raise HTTPException(409, "This result has nothing to base a plan on.")
    _ai_quota(db, user)
    db.commit()
    try:
        written = plans.ai_plan(possibilities[0]["name"], user, language=assessment.language or "English")
    except ModelsUnavailable:
        raise HTTPException(503, _BUSY)
    if not written:
        raise HTTPException(422, "We couldn't write a plan for this result.")
    assessment.result = {**assessment.result, "ai_plan": written}  # a new dict, so the JSON column saves
    db.commit()
    return {**found, "ai_plan": written, "can_write": False}
