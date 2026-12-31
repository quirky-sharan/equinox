"""Connected family: two accounts that agreed to look out for each other.

How a connection is proven, without sending any email ourselves:
1. The inviter names the other person's email address and gets a one-time code to pass on themselves (WhatsApp, a call).
2. Only an account signed in with that exact, confirmed address can use the code. Knowing just one of the two is useless.
3. The other person sees who is asking, chooses what to share, and agrees. Nothing is shared before that.
Each side can change what it shares, hide a single check, or end the connection at any time. Everything is read-only.
"""
import hashlib
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StringConstraints
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..demo import own_consented_account
from ..models import Assessment, FamilyLink, User, now
from ..schemas import Strict, text
from ..security import confirmed_user, consented_user, rate_limit
from . import assessments, labs, reminders, visits

router = APIRouter(prefix="/family", tags=["family"])
VALID_FOR = timedelta(hours=48)
MAX = 10
_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L
_WRONG = "That code doesn't work for this account. Check the code, and that you're signed in with the email that was invited."


Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]


class Shares(Strict):
    profile: bool = True
    checks: bool = True
    medicines: bool = True
    tests: bool = True
    visits: bool = True


class Invite(Strict):
    email: Email
    relation: text(30, 1)
    shares: Shares = Shares()


class Code(Strict):
    code: text(20, 8)


class Accept(Code):
    relation: text(30, 1)
    shares: Shares = Shares()


class Change(Strict):
    relation: text(30, 1) | None = None
    shares: Shares | None = None


def _hash(code: str) -> str:
    return hashlib.sha256("".join(c for c in code.upper() if c.isalnum()).encode()).hexdigest()


def _mine(db: Session, user: User) -> list[FamilyLink]:
    return list(db.scalars(select(FamilyLink).where(
        or_(FamilyLink.inviter_id == user.id, FamilyLink.member_id == user.id)).order_by(FamilyLink.created_at)))


def _own(db: Session, user: User, link_id: str) -> FamilyLink:
    link = db.get(FamilyLink, link_id)
    if not link or user.id not in (link.inviter_id, link.member_id):
        raise HTTPException(404, "We couldn't find that connection.")
    return link


def _describe(db: Session, user: User, link: FamilyLink) -> dict:
    inviter = link.inviter_id == user.id
    other = db.get(User, link.member_id if inviter else link.inviter_id) if link.member_id else None
    return {
        "id": link.id, "status": "active" if link.member_id else "pending",
        "expired": not link.member_id and link.expires_at < now(), "expires_at": link.expires_at,
        "name": other.name if other else "", "email": link.email if inviter else (other.email if other else ""),
        "relation": link.inviter_calls_member if inviter else link.member_calls_inviter,
        "i_share": link.inviter_shares if inviter else link.member_shares,
        "they_share": (link.member_shares if inviter else link.inviter_shares) if link.member_id else {},
        "since": link.accepted_at,
    }


def _all(db: Session, user: User) -> list[dict]:
    return [_describe(db, user, link) for link in _mine(db, user)]


def _connector(user: User = Depends(own_consented_account), _: User = Depends(confirmed_user)) -> User:
    """Connecting needs a confirmed address: otherwise anyone could sign up as someone's mother."""
    return user


@router.get("")
def list_all(user: User = Depends(consented_user), db: Session = Depends(get_db)):
    return _all(db, user)


@router.post("/invites", status_code=201)
def invite(body: Invite, user: User = Depends(_connector), db: Session = Depends(get_db)):
    rate_limit(db, f"invite:{user.id}", 10, 86400, "You've made a lot of invites today. Please try again tomorrow.")
    email = body.email.lower()
    if email == user.email.lower():
        raise HTTPException(422, "That's your own email address. Enter the address your family member signs in with.")
    links = _mine(db, user)
    if any(d["email"].lower() == email and d["status"] == "active" for d in (_describe(db, user, link) for link in links)):
        raise HTTPException(409, "You're already connected with this person.")
    for link in links:  # a new code replaces an unused one
        if not link.member_id and link.email == email:
            db.delete(link)
            links = [other for other in links if other is not link]
    if len(links) >= MAX:
        raise HTTPException(409, f"You can connect with up to {MAX} people.")
    code = "".join(secrets.choice(_LETTERS) for _ in range(8))
    db.add(FamilyLink(inviter_id=user.id, email=email, inviter_calls_member=body.relation, code_hash=_hash(code),
                      inviter_shares=body.shares.model_dump(), expires_at=now() + VALID_FOR))
    db.commit()
    # Shown once. Whether the address already has an account is not said: that would reveal who uses Pulse.
    return {"code": f"{code[:4]}-{code[4:]}", "email": email, "links": _all(db, user)}


def _waiting(db: Session, user: User, code: str) -> FamilyLink:
    rate_limit(db, f"code:{user.id}", 10, 3600, "Too many tries. Please wait an hour and try again.")
    link = db.scalar(select(FamilyLink).where(FamilyLink.code_hash == _hash(code)))
    if not link or link.member_id or link.expires_at < now() or link.email != user.email.lower() or link.inviter_id == user.id:
        raise HTTPException(404, _WRONG)
    return link


@router.post("/invites/look")
def look(body: Code, user: User = Depends(_connector), db: Session = Depends(get_db)):
    """Who is asking, before deciding."""
    link = _waiting(db, user, body.code)
    inviter = db.get(User, link.inviter_id)
    return {"name": inviter.name, "email": inviter.email, "calls_you": link.inviter_calls_member, "they_share": link.inviter_shares}


@router.post("/invites/accept")
def accept(body: Accept, user: User = Depends(_connector), db: Session = Depends(get_db)):
    link = _waiting(db, user, body.code)
    if any(link.inviter_id in (other.inviter_id, other.member_id) for other in _mine(db, user)):
        raise HTTPException(409, "You're already connected with this person.")
    if len(_mine(db, user)) >= MAX:
        raise HTTPException(409, f"You can connect with up to {MAX} people.")
    link.member_id, link.member_calls_inviter, link.member_shares = user.id, body.relation, body.shares.model_dump()
    link.code_hash, link.accepted_at = None, now()
    db.commit()
    return _all(db, user)


@router.patch("/{link_id}")
def change(link_id: str, body: Change, user: User = Depends(own_consented_account), db: Session = Depends(get_db)):
    """Only ever changes the caller's own side."""
    link = _own(db, user, link_id)
    side = "inviter" if link.inviter_id == user.id else "member"
    if body.shares:
        setattr(link, f"{side}_shares", body.shares.model_dump())
    if body.relation:
        setattr(link, "inviter_calls_member" if side == "inviter" else "member_calls_inviter", body.relation)
    db.commit()
    return _all(db, user)


@router.delete("/{link_id}")
def leave(link_id: str, user: User = Depends(own_consented_account), db: Session = Depends(get_db)):
    """Either side can end it, at once and for both."""
    db.delete(_own(db, user, link_id))
    db.commit()
    return _all(db, user)


def _relative(db: Session, user: User, link_id: str) -> tuple[User, dict]:
    link = _own(db, user, link_id)
    if not link.member_id:
        raise HTTPException(409, "They haven't accepted yet.")
    inviter = link.inviter_id == user.id
    return db.get(User, link.member_id if inviter else link.inviter_id), link.member_shares if inviter else link.inviter_shares


@router.get("/{link_id}/overview")
def overview(link_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    """Everything this relative shares, and nothing they don't."""
    person, shares = _relative(db, user, link_id)
    data = {"name": person.name, "shares": shares}
    if shares.get("profile"):
        data["profile"] = {"birth_year": person.birth_year, "country": person.country, **(person.profile or {})}
    if shares.get("checks"):
        rows = db.scalars(select(Assessment).where(
            Assessment.user_id == person.id, Assessment.status == "completed", Assessment.private.is_(False))
            .order_by(Assessment.created_at.desc()).limit(50))
        data["checks"] = [{"id": a.id, "created_at": a.created_at, "headline": a.headline, "urgency": a.urgency,
                           "possibilities": [p["name"] for p in (a.result or {}).get("possibilities", [])]} for a in rows]
    if shares.get("medicines"):
        data["medicines"] = reminders.describe(db, person.id)
    if shares.get("tests"):
        data["tests"] = labs.list_for(db, person.id)
    if shares.get("visits"):
        data["visits"] = visits.list_for(db, person.id)
    return data


@router.get("/{link_id}/checks/{assessment_id}")
def check(link_id: str, assessment_id: str, user: User = Depends(consented_user), db: Session = Depends(get_db)):
    person, shares = _relative(db, user, link_id)
    found = shares.get("checks") and db.scalar(select(Assessment).where(
        Assessment.id == assessment_id, Assessment.user_id == person.id, Assessment.status == "completed",
        Assessment.private.is_(False)))
    if not found:
        raise HTTPException(404, "They aren't sharing that check.")
    profile = (person.profile or {}) if shares.get("profile") else {}
    return {**assessments.describe(found, person.profile), "rating": None,
            "person": {"name": person.name, "birth_year": person.birth_year if shares.get("profile") else None, "profile": profile}}
