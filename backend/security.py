"""Sign-in (Firebase ID tokens), consent gate and rate limits."""
import time

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .legal import has_accepted
from .models import User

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
    if not claims["sub"] or not claims.get("email"):
        raise HTTPException(401, "This account has no email address.")
    return claims


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer), db: Session = Depends(get_db)
) -> User:
    if not credentials:
        raise HTTPException(401, "Please sign in.")
    claims = verify_token(credentials.credentials)
    if not claims.get("email_verified"):
        raise HTTPException(403, {"code": "email_unverified", "message": "Please confirm your email address first."})

    by_uid = select(User).where(User.firebase_uid == claims["sub"])
    user = db.scalar(by_uid)
    if user:
        return user
    db.add(User(firebase_uid=claims["sub"], email=claims["email"], name=(claims.get("name") or "")[:100]))
    try:
        db.commit()
    except IntegrityError:  # two first requests arrived together
        db.rollback()
    return db.scalar(by_uid)


def consented_user(user: User = Depends(current_user), db: Session = Depends(get_db)) -> User:
    if not has_accepted(db, user):
        raise HTTPException(403, {"code": "consent_required", "message": "Please accept the current terms first."})
    return user


def client_ip(request: Request) -> str:
    # Vercel sets x-real-ip itself, so visitors cannot fake it there.
    if settings.is_production and (ip := request.headers.get("x-real-ip")):
        return ip
    return request.client.host if request.client else "unknown"


def rate_limit(db: Session, key: str, limit: int, seconds: int, message: str | None = None) -> None:
    """Fixed-window counter kept in the database, so it holds across serverless instances."""
    window = int(time.time()) // seconds * seconds
    count = db.scalar(text(
        "INSERT INTO rate_limits (key, \"window\", count) VALUES (:key, :window, 1) "
        "ON CONFLICT (key, \"window\") DO UPDATE SET count = rate_limits.count + 1 RETURNING count"
    ), {"key": key, "window": window})
    if count == 1:  # first hit of a window: a cheap moment to clear out old rows
        db.execute(text("DELETE FROM rate_limits WHERE \"window\" < :old"), {"old": window - 172800})
    db.commit()
    if count > limit:
        raise HTTPException(
            429, message or "Too many requests. Please wait a little and try again.",
            headers={"Retry-After": str(window + seconds - int(time.time()))},
        )
