import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, TypeDecorator
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def new_id() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


def _owner(nullable: bool = False):
    return mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=nullable)


class UtcDateTime(TypeDecorator):
    """Always timezone-aware. SQLite forgets the zone, and a browser would then show the wrong hour."""
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    firebase_uid: Mapped[str] = mapped_column(String(128), unique=True)
    email: Mapped[str] = mapped_column(String(320))  # empty for people who sign in with their phone number
    phone: Mapped[str] = mapped_column(String(20), default="", server_default="")
    name: Mapped[str] = mapped_column(String(100), default="")
    country: Mapped[str | None] = mapped_column(String(2))
    birth_year: Mapped[int | None] = mapped_column(Integer)
    profile: Mapped[dict] = mapped_column(JSON, default=dict)  # validated by schemas.HealthProfile
    training_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    human_until: Mapped[datetime | None] = mapped_column(UtcDateTime)  # passed the bot check until then
    # Second step at sign-in (see twostep.py). No secret: it is off.
    totp_secret: Mapped[str | None] = mapped_column(String(32))
    totp_step: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # the last code used, so none works twice
    recovery_codes: Mapped[list | None] = mapped_column(JSON)  # hashes of the ones still unused
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class TrustedDevice(Base):
    """A browser that has passed the second step."""
    __tablename__ = "trusted_devices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime)


class Consent(Base):
    """Append-only record of what each person agreed to, and when."""
    __tablename__ = "consents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    kind: Mapped[str] = mapped_column(String(30))
    version: Mapped[str] = mapped_column(String(20))
    granted: Mapped[bool] = mapped_column(Boolean)
    country: Mapped[str | None] = mapped_column(String(2))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    status: Mapped[str] = mapped_column(String(20), default="active")  # active | completed | crisis
    ready: Mapped[bool] = mapped_column(Boolean, default=False)
    language: Mapped[str | None] = mapped_column(String(40))
    search_terms: Mapped[list] = mapped_column(JSON, default=list)
    red_flags: Mapped[list] = mapped_column(JSON, default=list)
    red_flags_dismissed: Mapped[bool] = mapped_column(Boolean, default=False)
    urgency: Mapped[str | None] = mapped_column(String(20))
    headline: Mapped[str | None] = mapped_column(String(300))
    result: Mapped[dict | None] = mapped_column(JSON)
    # {"answers": [{key, question, answer}]}: what the interview left open, filled in before the doctor's report
    report: Mapped[dict | None] = mapped_column(JSON)
    private: Mapped[bool] = mapped_column(Boolean, default=False)  # hidden from connected family
    training_ok: Mapped[bool] = mapped_column(Boolean, default=False)
    rating: Mapped[int | None] = mapped_column(Integer)
    rating_text: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now, index=True)
    completed_at: Mapped[datetime | None] = mapped_column(UtcDateTime)

    messages: Mapped[list["Message"]] = relationship(
        order_by="Message.seq", cascade="all, delete-orphan", passive_deletes=True)


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (UniqueConstraint("assessment_id", "seq"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    assessment_id: Mapped[str] = mapped_column(ForeignKey("assessments.id", ondelete="CASCADE"), index=True)
    seq: Mapped[int] = mapped_column(Integer)
    role: Mapped[str] = mapped_column(String(10))  # user | assistant
    content: Mapped[str] = mapped_column(Text)


class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    clinic_name: Mapped[str] = mapped_column(String(200))
    clinic_phone: Mapped[str] = mapped_column(String(20))
    specialty: Mapped[str] = mapped_column(String(100))
    patient_name: Mapped[str] = mapped_column(String(100))
    reason: Mapped[str] = mapped_column(String(300), default="")
    preferred_times: Mapped[str] = mapped_column(String(200), default="")
    # calling | in_progress | processing | confirmed | not_confirmed | no_answer | failed
    status: Mapped[str] = mapped_column(String(20), default="calling")
    provider_call_id: Mapped[str | None] = mapped_column(String(64), unique=True)
    date_text: Mapped[str | None] = mapped_column(String(100))
    time_text: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    transcript: Mapped[str | None] = mapped_column(Text)
    seen: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    ended_at: Mapped[datetime | None] = mapped_column(UtcDateTime)


class Visit(Base):
    """An appointment the person arranged themselves, by phone or on a booking site."""
    __tablename__ = "visits"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    assessment_id: Mapped[str | None] = mapped_column(ForeignKey("assessments.id", ondelete="SET NULL"))
    doctor: Mapped[str] = mapped_column(String(160))
    specialty: Mapped[str] = mapped_column(String(80), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(String(300), default="")
    # Local calendar date and clock time as the person means them: an appointment at 10:30 is 10:30 wherever they are.
    date: Mapped[str] = mapped_column(String(10))
    time: Mapped[str] = mapped_column(String(5), default="")
    note: Mapped[str] = mapped_column(String(300), default="")
    status: Mapped[str] = mapped_column(String(10), default="planned")  # planned | done | cancelled
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    medicine: Mapped[str] = mapped_column(String(80))
    note: Mapped[str] = mapped_column(String(160), default="")
    times: Mapped[list] = mapped_column(JSON)  # ["08:00", "20:00"], local clock time
    days: Mapped[list] = mapped_column(JSON, default=list)  # 0 Monday .. 6 Sunday; empty means every day
    starts_on: Mapped[str] = mapped_column(String(10))
    ends_on: Mapped[str | None] = mapped_column(String(10))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class Dose(Base):
    """One dose ticked off."""
    __tablename__ = "doses"
    __table_args__ = (UniqueConstraint("reminder_id", "date", "time"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    reminder_id: Mapped[str] = mapped_column(ForeignKey("reminders.id", ondelete="CASCADE"), index=True)
    date: Mapped[str] = mapped_column(String(10))
    time: Mapped[str] = mapped_column(String(5))
    taken_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class LabTest(Base):
    __tablename__ = "lab_tests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = _owner()
    assessment_id: Mapped[str | None] = mapped_column(ForeignKey("assessments.id", ondelete="SET NULL"))
    test_id: Mapped[str | None] = mapped_column(String(40))  # in knowledge/tests.json; none for one typed by hand
    name: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(10), default="planned")  # planned | booked | done
    date: Mapped[str | None] = mapped_column(String(10))
    result: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class FamilyLink(Base):
    """Two accounts that agreed to see each other's health details. Each side decides what the other may see."""
    __tablename__ = "family_links"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    inviter_id: Mapped[str] = _owner()
    member_id: Mapped[str | None] = _owner(nullable=True)  # filled in when they accept
    email: Mapped[str] = mapped_column(String(320))  # only this confirmed address can accept
    inviter_calls_member: Mapped[str] = mapped_column(String(30), default="")
    member_calls_inviter: Mapped[str] = mapped_column(String(30), default="")
    inviter_shares: Mapped[dict] = mapped_column(JSON, default=dict)
    member_shares: Mapped[dict] = mapped_column(JSON, default=dict)
    code_hash: Mapped[str | None] = mapped_column(String(64), index=True)  # cleared once used
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    accepted_at: Mapped[datetime | None] = mapped_column(UtcDateTime)


class RateLimit(Base):
    __tablename__ = "rate_limits"

    key: Mapped[str] = mapped_column(String(200), primary_key=True)
    window: Mapped[int] = mapped_column(Integer, primary_key=True)
    count: Mapped[int] = mapped_column(Integer, default=0)
