"""Anonymous, aggregate topics across people who allow their data to improve Pulse."""
from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Assessment, User, now
from ..security import consented_user

router = APIRouter(prefix="/trends", tags=["trends"])
MIN_PEOPLE = 5  # never show anything that fewer people than this have in common


@router.get("")
def trends(_: User = Depends(consented_user), db: Session = Depends(get_db)):
    rows = db.execute(select(Assessment.user_id, Assessment.result).where(
        Assessment.status == "completed", Assessment.training_ok.is_(True),
        Assessment.created_at > now() - timedelta(days=90),
    ).order_by(Assessment.created_at.desc()).limit(5000)).all()
    people: dict[str, set[str]] = defaultdict(set)
    for user_id, result in rows:
        for source in (result or {}).get("sources", [])[:3]:
            people[source["title"]].add(user_id)
    topics = [{"topic": t, "people": len(u)} for t, u in people.items() if len(u) >= MIN_PEOPLE]
    return {"min_people": MIN_PEOPLE, "days": 90,
            "topics": sorted(topics, key=lambda t: t["people"], reverse=True)[:12]}
