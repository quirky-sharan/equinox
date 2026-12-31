"""The optional second step at sign-in: a six-digit code from an authenticator app (TOTP, RFC 6238).

Pulse does this itself because it costs nothing: no text messages, and no paid Firebase plan. After a correct code the
browser gets a random token, so it isn't asked again for a while. Only the token's hash is stored.
"""
import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .models import TrustedDevice, User, now

REMEMBERED, ONE_VISIT = timedelta(days=30), timedelta(hours=12)
_WRONG = HTTPException(400, "That code isn't right. Codes change every 30 seconds, so try the newest one.")


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode()


def code_at(secret: str, step: int) -> str:
    digest = hmac.new(base64.b32decode(secret), struct.pack(">Q", step), hashlib.sha1).digest()
    at = digest[-1] & 15
    return f"{(struct.unpack('>I', digest[at:at + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def _matching_step(secret: str, code: str, after: int = 0) -> int | None:
    """Allows a phone clock that is up to 30 seconds off. A code never works twice."""
    current = int(time.time()) // 30
    return next((s for s in (current, current - 1, current + 1)
                 if s > after and hmac.compare_digest(code_at(secret, s), code)), None)


def _tidy(code: str) -> str:
    return "".join(c for c in code.upper() if c.isalnum())


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def check(db: Session, user: User, code: str) -> None:
    """Accepts the app's current code, or uses up one of the recovery codes."""
    db.refresh(user, with_for_update=True)  # two requests can't both use the same code
    code = _tidy(code)
    if len(code) == 6 and code.isdigit():
        step = _matching_step(user.totp_secret, code, user.totp_step)
        if step:
            user.totp_step = step
            return
    elif _hash(code) in (user.recovery_codes or []):
        user.recovery_codes = [c for c in user.recovery_codes if c != _hash(code)]
        return
    db.rollback()
    raise _WRONG


def turn_on(user: User, secret: str, code: str) -> list[str]:
    step = _matching_step(secret, _tidy(code))
    if not step:
        raise _WRONG
    codes = [secrets.token_hex(5).upper() for _ in range(8)]
    user.totp_secret, user.totp_step, user.recovery_codes = secret, step, [_hash(c) for c in codes]
    return [f"{c[:5]}-{c[5:]}" for c in codes]


def turn_off(db: Session, user: User) -> None:
    user.totp_secret, user.totp_step, user.recovery_codes = None, 0, None
    db.execute(delete(TrustedDevice).where(TrustedDevice.user_id == user.id))


def trust(db: Session, user: User, remember: bool) -> str:
    db.execute(delete(TrustedDevice).where(TrustedDevice.user_id == user.id, TrustedDevice.expires_at < now()))
    token = secrets.token_urlsafe(32)
    db.add(TrustedDevice(user_id=user.id, token_hash=_hash(token), expires_at=now() + (REMEMBERED if remember else ONE_VISIT)))
    return token


def is_trusted(db: Session, user: User, token: str | None) -> bool:
    return bool(token) and db.scalar(select(TrustedDevice.id).where(
        TrustedDevice.user_id == user.id, TrustedDevice.token_hash == _hash(token), TrustedDevice.expires_at > now())) is not None
