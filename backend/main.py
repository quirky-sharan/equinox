import logging
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .config import settings
from .countries import help_lines
from .db import migrate
from .legal import training_default
from .routes import advice, appointments, assessments, care, family, labs, me, plans, reminders, trends, twostep, visits
from .security import too_fast

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)  # its request lines would include API keys in URLs
log = logging.getLogger("pulse")

MAX_BODY = 64 * 1024
MAX_WEBHOOK_BODY = 2 * 1024 * 1024


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.check()
    migrate()
    yield


app = FastAPI(
    title="Pulse API", version="1.0.0", lifespan=lifespan,
    docs_url=None if settings.is_production else "/api/docs",
    openapi_url=None if settings.is_production else "/api/openapi.json", redoc_url=None,
)
for module in (me, twostep, assessments, appointments, care, trends, plans, advice, reminders, labs, visits, family):
    app.include_router(module.router, prefix="/api")


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.url.path not in ("/api/health", "/api/appointments/webhook") and too_fast(request):
        return JSONResponse({"detail": "Too many requests. Please wait a minute and try again."}, 429, {"Retry-After": "60"})
    limit = MAX_WEBHOOK_BODY if request.url.path == "/api/appointments/webhook" else MAX_BODY
    if "transfer-encoding" in request.headers:  # a body of unstated size would slip past the check below
        return JSONResponse({"detail": "Please send the request with its length."}, 411)
    length = request.headers.get("content-length", "0")
    if not length.isdigit() or int(length) > limit:
        return JSONResponse({"detail": "That request is too large."}, 413)
    try:
        response = await call_next(request)
    except Exception:
        reference = uuid.uuid4().hex[:8]
        log.exception("unhandled error %s on %s", reference, request.url.path)
        response = JSONResponse({"detail": f"Something went wrong on our side. Reference: {reference}"}, 500)
    # Health data must never sit in a browser or proxy cache.
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, error: RequestValidationError):
    """Say which field is wrong without echoing back what was sent."""
    first = error.errors()[0]
    field = " ".join(str(part) for part in first["loc"][1:]).replace("_", " ")
    return JSONResponse({"detail": f"{field}: {first['msg'].removeprefix('Value error, ')}".strip(": ")}, 422)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/region")
def region(request: Request, country: str = Query("", pattern="^([A-Z]{2})?$")):
    """Help numbers and defaults for a country. With none given, guesses the visitor's. Needs no sign-in."""
    country = country or request.headers.get("x-vercel-ip-country", "").upper()
    if not (len(country) == 2 and country.isalpha()):
        country = None
    return {"country": country, "help": help_lines(country), "training_default": bool(country) and training_default(country),
            "phone_sign_in": settings.PHONE_SIGN_IN}
