"""Which documents people must accept, and the record that they did."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from .countries import is_opt_in_region
from .models import Consent, User

# Change this whenever the Terms, Privacy Policy or Disclaimer change in substance:
# everyone is then asked to accept again. Keep in step with frontend/src/legal/content.js.
LEGAL_VERSION = "2026-12-25"
REQUIRED = ("adult", "terms", "privacy", "disclaimer", "health_data")


def record(db: Session, user: User, choices: dict[str, bool]) -> None:
    for kind, granted in choices.items():
        db.add(Consent(user_id=user.id, kind=kind, version=LEGAL_VERSION, granted=granted, country=user.country))


def has_accepted(db: Session, user: User) -> bool:
    accepted = set(db.scalars(select(Consent.kind).where(
        Consent.user_id == user.id, Consent.version == LEGAL_VERSION, Consent.granted.is_(True)
    )))
    return accepted.issuperset(REQUIRED)


def training_default(country: str) -> bool:
    """On by default, except where the law wants people to opt in themselves."""
    return not is_opt_in_region(country)
