from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from .models import now

Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)]
Country = Annotated[str, StringConstraints(pattern=r"^[A-Z]{2}$")]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HealthProfile(Strict):
    sex: Literal["female", "male", "other", "undisclosed", ""] = ""
    height_cm: int | None = Field(None, ge=50, le=260)
    weight_kg: float | None = Field(None, ge=20, le=400)
    blood_group: Literal["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown", ""] = ""
    conditions: Long = ""
    medications: Long = ""
    allergies: Long = ""
    family_history: Long = ""
    habits: Long = ""


def _adult(year: int | None) -> int | None:
    if year is not None and not 1900 <= year <= now().year - 18:
        raise ValueError("Pulse is only for people aged 18 or over.")
    return year


class Onboarding(Strict):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    country: Country
    birth_year: int
    adult: Literal[True]
    terms: Literal[True]
    privacy: Literal[True]
    disclaimer: Literal[True]
    health_data: Literal[True]
    training: bool

    _check = field_validator("birth_year")(_adult)


class MeUpdate(Strict):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] | None = None
    country: Country | None = None
    birth_year: int | None = None
    profile: HealthProfile | None = None
    training_opt_in: bool | None = None

    _check = field_validator("birth_year")(_adult)


class Answer(Strict):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    seq: int = Field(ge=0, le=100)  # position the client expects this answer to take


Reply = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
Date = Annotated[str, StringConstraints(pattern=r"^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$")]
Clock = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


def text(longest: int, shortest: int = 0):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=shortest, max_length=longest)]


class ReportAnswers(Strict):
    answers: dict[Annotated[str, StringConstraints(max_length=30)], Reply] = Field(max_length=20)


class Rating(Strict):
    rating: int = Field(ge=1, le=5)
    text: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""


class CallRequest(Strict):
    clinic_id: Short
    patient_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = ""
    preferred_times: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    consent: Literal[True]  # the person agreed to share these details with the clinic


class AppointmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    clinic_name: str
    clinic_phone: str
    specialty: str
    patient_name: str
    status: str
    date_text: str | None
    time_text: str | None
    notes: str | None
    summary: str | None
    transcript: str | None
    seen: bool
    created_at: datetime
