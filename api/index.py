"""Vercel entry point: every /api/* request is served by the FastAPI app."""
from backend.config import settings
from backend.db import migrate
from backend.main import app  # noqa: F401

# Not every serverless runtime fires the app's startup hook, so the same checks also run on import.
settings.check()
migrate()
