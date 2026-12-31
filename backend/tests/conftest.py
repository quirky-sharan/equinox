import os
import tempfile

# Set before the app is imported: tests never touch real services or the real database.
os.environ.update({
    "ENVIRONMENT": "test", "FIREBASE_PROJECT_ID": "test-project", "FIREBASE_AUTH_EMULATOR_HOST": "",
    "GROQ_API_KEY": "test", "VAPI_API_KEY": "test", "VAPI_PHONE_NUMBER_ID": "phone",
    "VAPI_WEBHOOK_SECRET": "hook-secret", "PUBLIC_URL": "https://pulse.test", "GEOAPIFY_API_KEY": "test",
    "AI_CALL_CLINICS": '[{"id":"demo","name":"Demo Clinic","phone":"+910000000000"}]',
    "AI_CALL_USERS": "caller@example.com", "ASSESSMENTS_PER_USER_PER_DAY": "5",
})
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or (
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db").replace("\\", "/"))

import time  # noqa: E402

import jwt  # noqa: E402
import pytest  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import rsa  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend import security  # noqa: E402
from backend.ai import engine, llm  # noqa: E402
from backend.db import Base, SessionLocal  # noqa: E402
from backend.main import app  # noqa: E402

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class _Jwks:
    def get_signing_key_from_jwt(self, token):
        jwt.get_unverified_header(token)
        return type("K", (), {"key": KEY.public_key()})


def token(uid="u1", email="a@example.com", key=KEY, **claims):
    body = {"sub": uid, "email": email, "email_verified": True, "name": "Asha", "aud": "test-project",
            "iss": "https://securetoken.google.com/test-project", "iat": int(time.time()),
            "exp": int(time.time()) + 600, **claims}
    return jwt.encode(body, key, algorithm="RS256", headers={"kid": "k"})


@pytest.fixture(scope="session")
def _app():
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


@pytest.fixture(autouse=True)
def _clean(_app, monkeypatch):
    monkeypatch.setattr(security, "_jwks", _Jwks())
    security._hits.clear()
    with SessionLocal() as db:
        for table in reversed(Base.metadata.sorted_tables):
            db.execute(table.delete())
        db.commit()


class Person:
    """A signed-in browser."""
    def __init__(self, client, **claims):
        self.client, self.headers = client, {"Authorization": f"Bearer {token(**claims)}"}

    def __getattr__(self, method):
        return lambda path, **kw: self.client.request(method.upper(), f"/api{path}", headers=self.headers, **kw)

    def onboard(self, **changes):
        body = {"name": "Asha", "country": "IN", "birth_year": 1995, "adult": True, "terms": True, "privacy": True,
                "disclaimer": True, "health_data": True, "training": True, **changes}
        return self.post("/me/onboarding", json=body)


@pytest.fixture
def anyone(_app):
    return lambda **claims: Person(_app, **claims)


@pytest.fixture
def person(anyone):
    p = anyone()
    assert p.onboard().status_code == 200
    return p


@pytest.fixture
def ai(monkeypatch):
    """A stand-in model. Set .turn / .summary / .call, or .down = True to simulate an outage."""
    class Fake:
        down = False
        asked: list = []
        turn = engine.Turn(language="English", reply="How bad is it, 1 to 10?", quick_replies=["3", "7"], ready=False, emergency=False,
                           distress=False, search_terms=["migraine", "headache"])
        summary = engine.Summary(
            headline="This could be a migraine", urgency="self_care", explanation="...",
            possibilities=[engine.Possibility(name="Migraine", fit="strong", why="...", sources=[1, 99])],
            do=["Rest"], avoid=["Screens"], food_and_drink=[], watch_for=["Fever"], who_to_see="GP",
            when_to_go="This week", questions_for_doctor=["?"], profile_notes=[],
            clinician_note=engine.ClinicianNote(chief_complaint="", considerations=""))
        call = engine.CallOutcome(confirmed=True, date="Monday, 5 January 2027", time="10:30 AM", notes="Bring ID",
                                  summary="Booked for Monday at 10:30.")

    fake = Fake()
    fake.asked = []

    def ask(messages, shape, **_):
        fake.asked.append(messages)
        if fake.down:
            raise llm.ModelsUnavailable
        return {engine.Turn: fake.turn, engine.Summary: fake.summary, engine.CallOutcome: fake.call}[shape].model_copy(deep=True)

    monkeypatch.setattr(llm, "ask", ask)
    return fake
