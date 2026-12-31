"""Sign-in (Firebase ID tokens), consent gate, bot check and rate limits."""
import hashlib
import logging
import threading
import time
from datetime import timedelta

import httpx
import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .legal import has_accepted
from .models import User, now
from .twostep import is_trusted

log = logging.getLogger("pulse.security")
_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
_jwks = jwt.PyJWKClient(_JWKS_URL, cache_keys=True, lifespan=3600, timeout=8)
_bearer = HTTPBearer(auto_error=False)


def verify_token(token: str) -> dict:
    project = settings.FIREBASE_PROJECT_ID
    checks = {
        "audience": project,
        "issuer": f"https://securetoken.google.com/{project}",
        "options": {"require": ["exp", "iat", "sub", "aud", "iss"]},
    }
    try:
        if settings.FIREBASE_AUTH_EMULATOR_HOST and not settings.is_production:
            # The local emulator issues unsigned tokens. config.check() blocks this in production.
            claims = jwt.decode(token, algorithms=["none"], **{
                **checks, "options": {**checks["options"], "verify_signature": False,
                                      "verify_aud": True, "verify_iss": True, "verify_exp": True},
            })
        else:
            key = _jwks.get_signing_key_from_jwt(token).key
            claims = jwt.decode(token, key, algorithms=["RS256"], leeway=30, **checks)
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Sign-in is temporarily unavailable. Please try again.")
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session has expired. Please sign in again.")
    if not claims["sub"] or not (claims.get("email") or claims.get("phone_number")):
        raise HTTPException(401, "This account has no email address or phone number.")
    return claims


# Throwaway inboxes: the cheapest way to make a hundred fake accounts.
_THROWAWAY = set(
    "mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com grr.la 10minutemail.com "
    "10minutemail.net temp-mail.org temp-mail.io tempmail.com tempmail.net tempmailo.com tempmail.plus minutemail.com "
    "yopmail.com yopmail.net yopmail.fr throwawaymail.com trashmail.com trashmail.de getnada.com nada.email maildrop.cc "
    "dispostable.com fakeinbox.com mailnesia.com mintemail.com mohmal.com moakt.com emailondeck.com burnermail.io "
    "spamgourmet.com mytemp.email tempinbox.com discard.email mail-temp.com tempr.email inboxkitten.com 1secmail.com "
    "1secmail.net 1secmail.org dropmail.me harakirimail.com mailcatch.com tmail.ws fakemail.net emailfake.com "
    "generator.email spam4.me anonbox.net mail.tm mail.gw".split())


def network(request: Request) -> str:
    """The caller's address, scrambled so that no IP address is ever stored. Vercel sets x-real-ip itself, so on
    Vercel it can't be faked; anywhere else only the direct connection is trusted."""
    address = request.headers.get("x-real-ip") if settings.is_production else None
    address = address or (request.client.host if request.client else "unknown")
    if ":" in address:  # one home or phone owns a whole IPv6 /64, so count that as one
        address = ":".join(address.split(":")[:4])
    return hashlib.sha256(f"{settings.FIREBASE_PROJECT_ID}:{address}".encode()).hexdigest()[:20]


def signed_in(
    request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(_bearer), db: Session = Depends(get_db)
) -> User:
    if not credentials:
        raise HTTPException(401, "Please sign in.")
    claims = verify_token(credentials.credentials)
    email, phone = claims.get("email") or "", claims.get("phone_number") or ""
    by_uid = select(User).where(User.firebase_uid == claims["sub"])

    def known() -> User | None:
        found = db.scalar(by_uid)
        if found:  # not stored: the token always says how things stand now
            found.email_confirmed = bool(email and claims.get("email_verified"))
        return found

    user = known()
    if user:
        return user
    if email.rpartition("@")[2].lower() in _THROWAWAY:
        raise HTTPException(403, {"code": "email_not_allowed", "message":
                                  "Temporary email addresses don't work with Pulse. Please use your real one."})
    rate_limit(db, f"new:{network(request)}", settings.NEW_ACCOUNTS_PER_NETWORK_PER_DAY, 86400,
               "Too many new accounts from this network today. Please try again tomorrow.")
    db.add(User(firebase_uid=claims["sub"], email=email, phone=phone, name=(claims.get("name") or "")[:100]))
    try:
        db.commit()
    except IntegrityError:  # two first requests arrived together
        db.rollback()
    return known()


def current_user(request: Request, user: User = Depends(signed_in), db: Session = Depends(get_db)) -> User:
    if user.totp_secret and not is_trusted(db, user, request.headers.get("x-pulse-device")):
        raise HTTPException(403, {"code": "second_step", "message": "Please enter the code from your authenticator app."})
    return user


def consented_user(user: User = Depends(current_user), db: Session = Depends(get_db)) -> User:
    if not has_accepted(db, user):
        raise HTTPException(403, {"code": "consent_required", "message": "Please accept the current terms first."})
    return user


def confirmed_user(user: User = Depends(consented_user)) -> User:
    """For anything that trusts the address itself. Everything else works without confirming it, because the confirmation
    email often lands in spam and nobody should be locked out by that."""
    if not user.email_confirmed:
        raise HTTPException(403, {"code": "email_unverified", "message": "Please confirm your email address first."})
    return user


# --- bot check (Cloudflare Turnstile) ------------------------------------------------------------------------

HUMAN_FOR = timedelta(hours=12)


def human_check_on() -> bool:
    return bool(settings.TURNSTILE_SITE_KEY and settings.TURNSTILE_SECRET_KEY)


def human_user(user: User = Depends(consented_user)) -> User:
    """For everything that spends the AI quota: the person passed the bot check in the last 12 hours."""
    if human_check_on() and not (user.human_until and user.human_until > now()):
        raise HTTPException(403, {"code": "human_required", "message": "Please confirm you're a person first.",
                                  "site_key": settings.TURNSTILE_SITE_KEY})
    return user


def prove_human(db: Session, user: User, token: str) -> None:
    try:
        answer = httpx.post("https://challenges.cloudflare.com/turnstile/v0/siteverify", timeout=8,
                            data={"secret": settings.TURNSTILE_SECRET_KEY, "response": token}).json()
        passed, lasts = bool(answer.get("success")), HUMAN_FOR
    except (httpx.HTTPError, ValueError):
        # Cloudflare itself is down. Someone unwell shouldn't be locked out by that; every other limit still applies.
        log.warning("bot check unreachable")
        passed, lasts = True, timedelta(minutes=15)
    if not passed:
        raise HTTPException(400, "That check didn't work. Please try again.")
    user.human_until = now() + lasts
    db.commit()


# --- rate limits ---------------------------------------------------------------------------------------------

_hits: dict[str, list[int]] = {}
_hits_lock = threading.Lock()


def too_fast(request: Request) -> bool:
    """A quick per-network brake on every request, before any database work. It lives in this server instance's memory:
    the limits that must hold everywhere use rate_limit()."""
    minute, key = int(time.time()) // 60, network(request)
    with _hits_lock:
        if len(_hits) > 5000:
            for old in [k for k, (m, _) in _hits.items() if m != minute]:
                del _hits[old]
        entry = _hits.setdefault(key, [minute, 0])
        if entry[0] != minute:
            entry[:] = [minute, 0]
        entry[1] += 1
        return entry[1] > settings.REQUESTS_PER_MINUTE


def fair_limit(db: Session, kind: str, user: User, *, per_person: int, busy_after: int, message: str) -> None:
    """A daily allowance per person. When the whole site has had a busy day, whoever has already had a turn waits, but
    nobody is ever refused their first: a few greedy accounts cannot lock everyone else out."""
    mine = rate_limit(db, f"{kind}:{user.id}", per_person, 86400, message)
    everyone = rate_limit(db, f"{kind}:all", None, 86400)
    if mine > 1 and everyone > busy_after:
        raise HTTPException(429, "Pulse has had a very busy day, so extra turns are paused until tomorrow to leave room "
                                 "for everyone. If you need care now, please contact a doctor.")


def rate_limit(db: Session, key: str, limit: int | None, seconds: int, message: str | None = None) -> int:
    """Fixed-window counter kept in the database, so it holds across serverless instances. Returns the count."""
    window = int(time.time()) // seconds * seconds
    count = db.scalar(text(
        "INSERT INTO rate_limits (key, \"window\", count) VALUES (:key, :window, 1) "
        "ON CONFLICT (key, \"window\") DO UPDATE SET count = rate_limits.count + 1 RETURNING count"
    ), {"key": key, "window": window})
    if count == 1:  # first hit of a window: a cheap moment to clear out old rows
        db.execute(text("DELETE FROM rate_limits WHERE \"window\" < :old"), {"old": window - 172800})
    db.commit()
    if limit is not None and count > limit:
        raise HTTPException(
            429, message or "Too many requests. Please wait a little and try again.",
            headers={"Retry-After": str(window + seconds - int(time.time()))},
        )
    return count
