"""All configuration comes from environment variables (or backend/.env locally)."""
import json
import os
from functools import cached_property
from pathlib import Path

from pydantic import BaseModel, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Clinic(BaseModel):
    """A clinic that has agreed to receive AI booking calls."""
    id: str
    name: str
    phone: str
    specialty: str = "General Physician"
    address: str = ""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name(".env"), extra="ignore", env_ignore_empty=True
    )

    ENVIRONMENT: str = "production" if os.getenv("VERCEL") else "development"
    DATABASE_URL: str = "sqlite:///./pulse.db"
    PUBLIC_URL: str = ""  # e.g. https://pulse.vercel.app; needed for call webhooks

    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_AUTH_EMULATOR_HOST: str = ""  # local testing only

    GROQ_API_KEY: str = ""
    # Optional backups for when Groq's free quota runs out. Cloudflare is free and does not train on prompts.
    CLOUDFLARE_ACCOUNT_ID: str = ""
    CLOUDFLARE_API_TOKEN: str = ""
    # Vercel AI Gateway: $5 of free credit a month. Used only with providers that do not train on prompts.
    AI_GATEWAY_API_KEY: str = ""
    # OpenRouter's free models, as a last backup. Only ":free" models and the "openrouter/free" router are used.
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODELS: str = "openrouter/free"
    # Any other OpenAI-compatible provider; several model names can be separated by commas.
    FALLBACK_LLM_URL: str = ""
    FALLBACK_LLM_KEY: str = ""
    FALLBACK_LLM_MODEL: str = ""

    GEOAPIFY_API_KEY: str = ""

    VAPI_API_KEY: str = ""
    VAPI_PHONE_NUMBER_ID: str = ""
    VAPI_WEBHOOK_SECRET: str = ""
    # AI calls stay off unless BOTH lists are filled in.
    AI_CALL_CLINICS: str = "[]"  # JSON list of Clinic
    AI_CALL_USERS: str = ""      # comma-separated emails allowed to place AI calls

    # One shared login for showing Pulse to people (see demo.py). Empty: no demo.
    DEMO_EMAIL: str = "sample@gmail.com"
    # Shows "Continue with phone". Off until Firebase may send texts (docs/YOUR-TODO.md), so nobody sees a dead button.
    PHONE_SIGN_IN: bool = False

    # Cloudflare Turnstile: proves a person, not a bot, is using the AI. Off until both keys are set.
    TURNSTILE_SITE_KEY: str = ""
    TURNSTILE_SECRET_KEY: str = ""

    # Free-tier protection. Limits are per person, so nobody can use up the day for everyone else.
    ASSESSMENTS_PER_USER_PER_DAY: int = 3
    # Once this many checks have started in a day the free AI is getting low: everyone still gets their first check,
    # but second and third ones wait until tomorrow.
    ASSESSMENTS_BUSY_AFTER: int = 80
    NEW_ACCOUNTS_PER_NETWORK_PER_DAY: int = 40  # generous: a college or phone network can share one address
    REQUESTS_PER_MINUTE: int = 600  # per network address and server instance; a whole college can share one address
    AI_CALLS_PER_USER_PER_DAY: int = 3

    @field_validator("DATABASE_URL")
    @classmethod
    def _use_psycopg(cls, url: str) -> str:
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @cached_property
    def clinics(self) -> dict[str, Clinic]:
        return {c.id: c for c in (Clinic(**raw) for raw in json.loads(self.AI_CALL_CLINICS))}

    @cached_property
    def call_users(self) -> set[str]:
        return {e.strip().lower() for e in self.AI_CALL_USERS.split(",") if e.strip()}

    def check(self) -> None:
        """Refuse to start in production with an unsafe or incomplete setup."""
        if not self.is_production:
            return
        problems = []
        if self.DATABASE_URL.startswith("sqlite"):
            problems.append("DATABASE_URL must point to Postgres")
        if not self.FIREBASE_PROJECT_ID:
            problems.append("FIREBASE_PROJECT_ID is missing")
        if self.FIREBASE_AUTH_EMULATOR_HOST:
            problems.append("FIREBASE_AUTH_EMULATOR_HOST must not be set")
        if problems:
            raise RuntimeError("Unsafe production configuration: " + "; ".join(problems))


settings = Settings()
