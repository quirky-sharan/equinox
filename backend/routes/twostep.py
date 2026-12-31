"""Turning the second step on and off, and answering it."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session

from .. import twostep
from ..db import get_db
from ..demo import own_consented_account
from ..models import User
from ..schemas import Strict, text
from ..security import rate_limit, signed_in

router = APIRouter(prefix="/me/two-step", tags=["two-step"])


class Code(Strict):
    code: text(20, 6)


class Answer(Code):
    remember: bool = False


class TurnOn(Answer):
    secret: str = Field(pattern="^[A-Z2-7]{32}$")


def _slow(db: Session, user: User) -> None:
    rate_limit(db, f"two-step:{user.id}", 8, 900, "Too many tries. Please wait 15 minutes and try again.")


@router.post("/verify")
def verify(body: Answer, user: User = Depends(signed_in), db: Session = Depends(get_db)):
    if not user.totp_secret:
        raise HTTPException(409, "Two-step sign-in is off for this account.")
    _slow(db, user)
    twostep.check(db, user, body.code)
    device = twostep.trust(db, user, body.remember)
    db.commit()
    return {"device": device, "recovery_left": len(user.recovery_codes or [])}


@router.post("/new")
def new(user: User = Depends(own_consented_account)):
    """Nothing is saved yet: the secret only counts once a code made from it comes back."""
    return {"secret": twostep.new_secret()}


@router.post("/on")
def on(body: TurnOn, user: User = Depends(own_consented_account), db: Session = Depends(get_db)):
    if user.totp_secret:
        raise HTTPException(409, "Two-step sign-in is already on.")
    _slow(db, user)
    codes = twostep.turn_on(user, body.secret, body.code)
    device = twostep.trust(db, user, body.remember)
    db.commit()
    return {"recovery_codes": codes, "device": device}


@router.post("/off", status_code=204)
def off(body: Code, user: User = Depends(own_consented_account), db: Session = Depends(get_db)):
    if user.totp_secret:
        _slow(db, user)
        twostep.check(db, user, body.code)
        twostep.turn_off(db, user)
        db.commit()
