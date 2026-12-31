from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..ai import engine, labtests, redflags, report, specialties
from ..ai.llm import ModelsUnavailable
from ..config import settings
from ..countries import help_lines
from ..db import get_db
from ..demo import CHECKS_PER_DAY, is_demo
from ..models import Assessment, Message, User, now
from ..schemas import Answer, Rating, ReportAnswers
from ..security import consented_user, fair_limit, human_user, rate_limit

router = APIRouter(prefix="/assessments", tags=["assessments"])
_BUSY = ("Pulse is very busy or has reached today's free limit. Your answers are safe; please try again shortly. "
         "If you feel seriously unwell, don't wait for Pulse: call your local emergency number.")


def _own(db: Session, user: User, assessment_id: str) -> Assessment:
    assessment = db.scalar(select(Assessment).where(Assessment.id == assessment_id, Assessment.user_id == user.id))
    if not assessment:
        raise HTTPException(404, "We couldn't find that assessment.")
    return assessment


def _history(assessment: Assessment) -> list[dict]:
    return [{"role": m.role, "content": m.content} for m in assessment.messages]


def _care(a: Assessment) -> dict | None:
    if a.status != "completed" or not a.result:
        return None
    return {"specialty": specialties.describe(specialties.for_result(a.result)), "tests": labtests.for_result(a.result)}


def describe(a: Assessment, profile: dict | None = None) -> dict:
    finished = a.status == "completed" and bool(a.result)
    return {
        "id": a.id, "status": a.status, "ready": a.ready, "urgency": a.urgency, "headline": a.headline,
        "red_flags": a.red_flags, "red_flags_dismissed": a.red_flags_dismissed, "result": a.result,
        "rating": a.rating, "created_at": a.created_at, "messages": _history(a),
        "max_answers": engine.MAX_ANSWERS, "early_answers": engine.EARLY_ANSWERS,
        "done": _answered(a) >= engine.MAX_ANSWERS, "private": a.private, "care": _care(a),
        "report": report.state(a.result, a.report, profile) if finished else None,
    }


def _answered(a: Assessment) -> int:
    return sum(m.role == "user" for m in a.messages)


@router.post("", status_code=201)
def start(user: User = Depends(human_user), db: Session = Depends(get_db)):
    # Reuse an untouched assessment so reloading the page costs nothing.
    empty = db.scalar(select(Assessment).where(
        Assessment.user_id == user.id, Assessment.status == "active",
        select(func.count(Message.id)).where(Message.assessment_id == Assessment.id).scalar_subquery() == 1,
    ))
    if empty:
        return describe(empty)
    allowed = CHECKS_PER_DAY if is_demo(user) else settings.ASSESSMENTS_PER_USER_PER_DAY
    fair_limit(db, "assess", user, per_person=allowed, busy_after=settings.ASSESSMENTS_BUSY_AFTER,
               message=f"You've used today's {allowed} checks. They come back tomorrow. "
                       "If you need care now, please contact a doctor.")
    assessment = Assessment(user_id=user.id, training_ok=user.training_opt_in)
    assessment.messages = [Message(seq=0, role="assistant", content=engine.GREETING)]
    db.add(assessment)
    db.commit()
    return describe(assessment, user.profile)


@router.get("")
def history(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Assessment).where(Assessment.user_id == user.id, Assessment.status == "completed")
                      .order_by(Assessment.created_at.desc()).limit(100))
    return [{"id": a.id, "created_at": a.created_at, "headline": a.headline, "urgency": a.urgency,
             "rating": a.rating, "private": a.private, "possibilities": [p["name"] for p in (a.result or {}).get("possibilities", [])]}
            for a in rows]


@router.get("/{assessment_id}")
def read(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    return describe(_own(db, user, assessment_id), user.profile)


@router.post("/{assessment_id}/answers")
def answer(assessment_id: str, body: Answer, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    rate_limit(db, f"answer:{user.id}", 12, 60)
    # One person should not be able to use up much of the shared free AI quota.
    rate_limit(db, f"answers:{user.id}", 150 if is_demo(user) else 50, 86400, "You've reached today's limit for answers. Please come back tomorrow. "
               "If you need care now, please contact a doctor.")
    assessment = _own(db, user, assessment_id)
    history = _history(assessment)
    if assessment.status != "active" or _answered(assessment) >= engine.MAX_ANSWERS or body.seq != len(history):
        raise HTTPException(409, "This conversation has moved on. Please refresh the page.")

    # Safety first: these checks need no AI and cannot be talked out of.
    flags = redflags.emergencies(body.text)
    if not flags and redflags.is_crisis(body.text):
        assessment.status = "crisis"  # the message itself is deliberately not stored or sent to a model
        db.commit()
        return {"kind": "crisis", "help": help_lines(user.country)}

    new_flags = [f for f in flags if f not in assessment.red_flags]
    if new_flags:
        # Saved at once, so the warning survives even if the AI is unavailable a moment later.
        assessment.red_flags = [*assessment.red_flags, *new_flags]
        assessment.red_flags_dismissed = False
    db.commit()  # also releases the database connection while the model thinks

    try:
        turn = engine.next_turn(user, history, body.text, ready=assessment.ready, terms=assessment.search_terms)
    except ModelsUnavailable:
        if new_flags:
            return {"kind": "emergency", "red_flags": assessment.red_flags, "saved": False,
                    "help": help_lines(user.country)}
        raise HTTPException(503, _BUSY)

    if turn.emergency and not assessment.red_flags:
        new_flags = ["Possible emergency, noticed by the AI"]
        assessment.red_flags = new_flags
    assessment.search_terms = list(dict.fromkeys([*turn.search_terms, *assessment.search_terms]))[:16]
    assessment.ready, assessment.language = turn.ready, turn.language
    db.add_all([
        Message(assessment_id=assessment.id, seq=body.seq, role="user", content=body.text),
        Message(assessment_id=assessment.id, seq=body.seq + 1, role="assistant", content=turn.reply),
    ])
    try:
        db.commit()
    except IntegrityError:  # the same answer was sent twice
        db.rollback()
        raise HTTPException(409, "This conversation has moved on. Please refresh the page.")
    return {
        "kind": "emergency" if new_flags else "question", "saved": True, "reply": turn.reply, "ready": turn.ready,
        "done": body.seq // 2 + 1 >= engine.MAX_ANSWERS,
        "quick_replies": turn.quick_replies, "distress": turn.distress, "red_flags": assessment.red_flags,
        "help": help_lines(user.country),
    }


@router.post("/{assessment_id}/dismiss-warning")
def dismiss_warning(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    assessment = _own(db, user, assessment_id)
    assessment.red_flags_dismissed = True
    before = (assessment.result or {}).get("urgency_before")
    if assessment.status == "completed" and before:  # the warning came from a report answer, after the summary
        calmer = max(before, "soon", key=engine.URGENCY_ORDER.index)
        assessment.result = {**{k: v for k, v in assessment.result.items() if k != "urgency_before"}, "urgency": calmer}
        assessment.urgency = calmer
    db.commit()
    return describe(assessment, user.profile)


@router.post("/{assessment_id}/finish")
def finish(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    assessment = _own(db, user, assessment_id)
    if assessment.status == "completed":
        return describe(assessment, user.profile)
    transcript = _history(assessment)
    if assessment.status != "active" or _answered(assessment) < engine.EARLY_ANSWERS:
        raise HTTPException(409, "Please answer a little more first.")
    rate_limit(db, f"finish:{user.id}", 4, 60)
    try:
        result = engine.summarise(user, assessment, transcript)
    except ModelsUnavailable:
        raise HTTPException(503, _BUSY)
    assessment.result, assessment.status, assessment.ready = result, "completed", True
    assessment.urgency, assessment.headline = result["urgency"], result["headline"][:300]
    assessment.completed_at = now()
    db.commit()
    return describe(assessment, user.profile)


@router.post("/{assessment_id}/report")
def complete_report(assessment_id: str, body: ReportAnswers, user: User = Depends(consented_user),
                    db: Session = Depends(get_db)):
    """Fill the gaps before the doctor's page can be printed. Every open question needs an answer."""
    rate_limit(db, f"report:{user.id}", 20, 3600)
    assessment = _own(db, user, assessment_id)
    if assessment.status != "completed":
        raise HTTPException(409, "Please finish the check first.")
    wanted = report.state(assessment.result, assessment.report, user.profile)["questions"]
    pairs = [(q, body.answers.get(q["key"], "")) for q in wanted]
    if any(not answer for _, answer in pairs):
        raise HTTPException(422, "Please answer every question. \"I don't know\" is a fine answer.")

    flags = report.warning_signs([(q["question"], answer) for q, answer in pairs])
    if not flags and any(redflags.is_crisis(answer) for _, answer in pairs):
        return {"kind": "crisis", "help": help_lines(user.country)}  # deliberately not stored
    done = (assessment.report or {}).get("answers", [])
    assessment.report = {"answers": [*done, *({"key": q["key"], "question": q["question"], "answer": a} for q, a in pairs)]}
    new = [f for f in flags if f not in assessment.red_flags]
    if new:
        assessment.red_flags = [*assessment.red_flags, *new]
        assessment.red_flags_dismissed = False
        assessment.result = {**assessment.result, "red_flags": assessment.red_flags, "urgency": "emergency",
                             "urgency_before": assessment.result.get("urgency_before") or assessment.urgency}
        assessment.urgency = "emergency"
    db.commit()
    return {"kind": "emergency" if new else "saved", "assessment": describe(assessment, user.profile)}


class Privacy(BaseModel):
    private: bool


@router.post("/{assessment_id}/private")
def hide(assessment_id: str, body: Privacy, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """Hide one check from connected family, or show it again."""
    assessment = _own(db, user, assessment_id)
    assessment.private = body.private
    db.commit()
    return {"private": assessment.private}


@router.post("/{assessment_id}/rating")
def rate(assessment_id: str, body: Rating, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    assessment = _own(db, user, assessment_id)
    if assessment.status != "completed":
        raise HTTPException(409, "You can rate an assessment once it is finished.")
    assessment.rating, assessment.rating_text = body.rating, body.text or None
    db.commit()
    return {"rating": assessment.rating}


@router.delete("/{assessment_id}", status_code=204)
def remove(assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, assessment_id))
    db.commit()
