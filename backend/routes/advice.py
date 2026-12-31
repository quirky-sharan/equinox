"""Everyday advice for signed-in people: "can I eat this?" and what to expect from their medicines."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.orm import Session

from ..ai import foodcheck, medicines, plans
from ..ai.llm import ModelsUnavailable
from ..db import get_db
from ..models import User
from ..security import fair_limit, human_user

router = APIRouter(tags=["advice"])
_BUSY = "Pulse is very busy or has reached today's free AI limit. Please try again later."
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]


class FoodQuestion(BaseModel):
    food: Name
    plan_id: Annotated[str, StringConstraints(max_length=60, pattern=r"^[a-z0-9-]*$")] = ""
    condition: Text = ""
    medicines: list[Name] = Field(default=[], max_length=8)  # typed on the medicines page, maybe not in the profile


class MedicineList(BaseModel):
    medicines: list[Name] = Field(min_length=1, max_length=8)
    condition: Text = ""


@router.post("/foods/check")
def check_food(body: FoodQuestion, user: User = Depends(human_user), db: Session = Depends(get_db)):
    """The reviewed plan answers when it can; otherwise a model, within a small daily allowance."""
    profile = user.profile or {}
    allergies = profile.get("allergies", "")
    context = " ".join([body.condition, profile.get("conditions", ""), profile.get("medications", ""), *body.medicines])

    def safe(answer: dict) -> dict:
        return foodcheck.respect_allergies(foodcheck.respect_potassium(answer, context, body.food), allergies, body.food)
    plan_id = body.plan_id
    if not plan_id and body.condition:
        plan_id = next((p["id"] for p in plans.matching(body.condition)[:1]), "")
    if plan_id:
        found = foodcheck.from_library(body.food, plan_id)
        if found:
            return safe(plans.localise(found, user.country))
    fair_limit(db, "food", user, per_person=12, busy_after=120,
               message="You've reached today's limit for food questions. Please try again tomorrow.")
    db.commit()  # releases the database connection while the model thinks
    condition = body.condition or (plans._get(plan_id) or {}).get("title", "")
    try:
        answer = foodcheck.ask_model(body.food, condition, user, medicines=body.medicines)
    except ModelsUnavailable:
        raise HTTPException(503, _BUSY)
    if not answer:
        raise HTTPException(422, "That doesn't look like a food or drink. Try its everyday name.")
    return safe(answer)


@router.post("/medicines/guide")
def medicine_guide(body: MedicineList, user: User = Depends(human_user), db: Session = Depends(get_db)):
    fair_limit(db, "meds", user, per_person=4, busy_after=50,
               message="You've reached today's limit for medicine guides. Please try again tomorrow.")
    db.commit()
    try:
        return medicines.guide(list(dict.fromkeys(body.medicines)), body.condition, user)
    except ModelsUnavailable:
        raise HTTPException(503, _BUSY)
