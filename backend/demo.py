"""One shared login to show Pulse to people who can't or don't want to sign up.

The login itself is made once in Firebase, with the address in settings.DEMO_EMAIL; Pulse never knows its password.
Whoever signs in with it finds a made-up person with some history. Everyone with the login shares it, so what visitors
type is wiped and the samples come back on the first visit of each day, and nothing they do can lock the next one out.
"""
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException
from sqlalchemy import delete
from sqlalchemy.orm import Session

from . import legal
from .ai import engine
from .config import settings
from .models import Appointment, Assessment, Consent, Dose, FamilyLink, LabTest, Message, Reminder, User, Visit, now
from .security import consented_user, current_user, rate_limit

CHECKS_PER_DAY = 10  # shared by every visitor
_FAMILY_UID = "demo-family"
_INDIA = timezone(timedelta(hours=5, minutes=30))


def is_demo(user: User) -> bool:
    return bool(settings.DEMO_EMAIL) and user.email.lower() == settings.DEMO_EMAIL.lower()


def _refuse(user: User) -> User:
    if is_demo(user):
        raise HTTPException(403, {"code": "demo", "message": "This is switched off in the shared demo. "
                                                             "Create your own free account to use it."})
    return user


def own_account(user: User = Depends(current_user)) -> User:
    return _refuse(user)


def own_consented_account(user: User = Depends(consented_user)) -> User:
    return _refuse(user)


def prepare(db: Session, user: User) -> None:
    first_today = rate_limit(db, f"demo:{user.id}", None, 86400) == 1
    if first_today or not legal.has_accepted(db, user):
        _fill(db, user)


def _fill(db: Session, user: User) -> None:
    for table in (Assessment, Appointment, Visit, Reminder, LabTest, Consent):
        db.execute(delete(table).where(table.user_id == user.id))
    db.execute(delete(FamilyLink).where((FamilyLink.inviter_id == user.id) | (FamilyLink.member_id == user.id)))
    db.execute(delete(User).where(User.firebase_uid == _FAMILY_UID))

    user.name, user.country, user.birth_year, user.training_opt_in = "Riya (demo)", "IN", 1994, False
    user.profile = {"sex": "female", "height_cm": 162, "weight_kg": 60, "blood_group": "B+", "allergies": "Penicillin",
                    "medications": "Cetirizine 10 mg when needed", "conditions": "Seasonal allergies",
                    "family_history": "Mother: high blood pressure", "habits": "Long hours at a screen, little sleep"}
    legal.record(db, user, {**{k: True for k in legal.REQUIRED}, "training": False})
    mother = User(firebase_uid=_FAMILY_UID, email="family@example.com", name="Meena (demo)", country="IN", birth_year=1966,
                  profile={"sex": "female", "conditions": "High blood pressure", "medications": "Amlodipine 5 mg",
                           "allergies": "None"})
    db.add(mother)
    db.flush()

    today = datetime.now(_INDIA).date()

    def day(offset: int) -> str:
        return (today + timedelta(days=offset)).isoformat()

    headache = _check(user, 6, _HEADACHE, _HEADACHE_TALK, answers=[
        ("tried", "What have you taken for the headaches so far?", "Paracetamol once, it helped a little"),
        ("daily_life", "How is it affecting your day, for example sleep, work or eating?", "I had to stop working and lie down")])
    # This one still has open questions, so visitors can see how the doctor's report is completed.
    tired = _check(user, 1, _TIRED, _TIRED_TALK, questions=[
        {"key": "before", "question": "Have you felt this tired before?", "options": ["No, this is the first time", "Yes, before"]},
        {"key": "sign_1", "question": "Have you noticed heavier periods than usual?", "options": ["Yes", "No"]}])
    pressure = _check(mother, 3, _PRESSURE, _PRESSURE_TALK)
    db.add_all([headache, tired, pressure])
    db.flush()

    vitamin = Reminder(user_id=user.id, medicine="Vitamin D3", note="1 capsule after breakfast", times=["09:00"], days=[],
                       starts_on=day(-6))
    tablet = Reminder(user_id=mother.id, medicine="Amlodipine 5 mg", note="1 tablet", times=["08:00"], days=[], starts_on=day(-30))
    db.add_all([vitamin, tablet])
    db.flush()
    db.add_all([
        *(Dose(reminder_id=vitamin.id, date=day(-n), time="09:00") for n in (1, 2, 4)),
        *(Dose(reminder_id=tablet.id, date=day(-n), time="08:00") for n in range(5)),
        LabTest(user_id=user.id, assessment_id=tired.id, test_id="cbc", name="Complete blood count (CBC)", status="booked", date=day(2)),
        LabTest(user_id=user.id, test_id="vitamin_d", name="Vitamin D (25-OH)", status="done", date=day(-20),
                result="17 ng/mL (normal: 30 to 100)"),
        Visit(user_id=user.id, assessment_id=headache.id, doctor="Sample clinic (demo)", specialty="General physician",
              date=day(4), time="17:30", note="Take the doctor's report"),
        Visit(user_id=mother.id, doctor="Sample heart clinic (demo)", specialty="Cardiologist", date=day(9), time="11:00"),
        FamilyLink(inviter_id=user.id, member_id=mother.id, email=mother.email, inviter_calls_member="Mother",
                   member_calls_inviter="Daughter", inviter_shares=_ALL, member_shares=_ALL, expires_at=now(), accepted_at=now()),
    ])
    db.commit()


_ALL = {"profile": True, "checks": True, "medicines": True, "tests": True, "visits": True}


def _check(user: User, days_ago: int, summary: engine.Summary, talk: list[tuple[str, str]], *,
           answers: list[tuple[str, str, str]] = (), questions: list[dict] = ()) -> Assessment:
    at = now() - timedelta(days=days_ago)
    check = Assessment(user_id=user.id, status="completed", ready=True, language="English", red_flags=[], training_ok=False,
                       created_at=at, completed_at=at)
    result = engine.finalise(summary.model_copy(deep=True), [], check)
    check.result = {**result, "open_questions": list(questions), "ask_if_female": False}
    check.urgency, check.headline = result["urgency"], result["headline"]
    check.report = {"answers": [{"key": k, "question": q, "answer": a} for k, q, a in answers]}
    lines = [("assistant", engine.GREETING)]
    for i, (said, _) in enumerate(talk):
        lines.append(("user", said))
        lines.append(("assistant", talk[i + 1][1] if i + 1 < len(talk) else "Thank you, that gives me a clear picture."))
    check.messages = [Message(seq=i, role=role, content=content) for i, (role, content) in enumerate(lines)]
    return check


# Each pair: what the person said, and the question it answered (the first answers Pulse's greeting).
_HEADACHE_TALK = [
    ("A throbbing headache on the right side since this morning", ""),
    ("Yes, light makes it worse and I feel a bit sick", "Does light or noise make it worse, and do you feel sick with it?"),
    ("7. It built up over an hour", "How bad is it from 1 to 10, and did it come on suddenly or slowly?"),
    ("Yes, about once a month, often after little sleep", "Have you had headaches like this before?"),
]
_HEADACHE = engine.Summary(
    headline="This could be a migraine", urgency="routine",
    explanation="A throbbing headache on one side that light makes worse, with nausea, is a typical pattern for migraine. "
                "It is common and usually not dangerous, and a lot can help.",
    possibilities=[
        engine.Possibility(name="Migraine", fit="strong", why="One-sided, throbbing, worse with light, with nausea, and it keeps coming back.", sources=[]),
        engine.Possibility(name="Tension-type headache", fit="possible", why="Screen work and little sleep can cause it, but it is usually on both sides and without nausea.", sources=[])],
    do=["Rest in a dark, quiet room when it starts", "Drink water and eat something light", "Note when each headache starts and what came before it"],
    avoid=["Skipping meals", "Taking painkillers on more than two days a week"],
    food_and_drink=["Regular meals", "No more than two cups of coffee a day"],
    watch_for=["A sudden headache that is the worst of your life", "Weakness on one side, slurred speech or a drooping face", "Fever with a stiff neck"],
    who_to_see="A general physician", when_to_go="Book a routine visit in the next week or two.",
    questions_for_doctor=["Could something in my routine be setting these off?", "Which painkiller is safest for me?"],
    profile_notes=[engine.ProfileNote(title="Little sleep", detail="Short nights and long screen hours are common triggers.")],
    clinician_note=engine.ClinicianNote(chief_complaint="Recurring right-sided throbbing headache with light sensitivity and nausea.",
                                        considerations="Pattern fits migraine without aura."),
    specialty="neurology", tests=[])

_TIRED_TALK = [
    ("I'm tired all the time, even after sleeping", ""),
    ("About six weeks", "How long have you felt this way?"),
    ("I get out of breath on the stairs and my hair is falling out", "Have you noticed anything else with it?"),
    ("I sleep about six hours and I'm vegetarian", "How are your sleep and your meals?"),
]
_TIRED = engine.Summary(
    headline="Low iron or low vitamin levels could explain this", urgency="routine",
    explanation="Weeks of tiredness with breathlessness on stairs and hair loss often go together with low iron. Thyroid "
                "problems, low vitamin B12 and short sleep can feel the same, and simple blood tests tell them apart.",
    possibilities=[
        engine.Possibility(name="Iron deficiency", fit="strong", why="Tiredness, breathlessness on stairs and hair loss are typical.", sources=[]),
        engine.Possibility(name="Underactive thyroid", fit="possible", why="It also causes tiredness and hair loss.", sources=[]),
        engine.Possibility(name="Low vitamin B12", fit="possible", why="More common on a vegetarian diet.", sources=[])],
    do=["See a doctor and ask about blood tests", "Aim for seven to eight hours of sleep"],
    avoid=["Starting iron tablets before a blood test", "Tea or coffee right with meals"],
    food_and_drink=["Lentils, spinach and beans with lemon or orange", "Milk, curd or eggs for vitamin B12"],
    watch_for=["Chest pain or fainting", "Breathlessness while resting", "Black stools"],
    who_to_see="A general physician", when_to_go="Book a routine visit in the next week or two.",
    questions_for_doctor=["Which blood tests do I need?", "Do I need a supplement, and for how long?"], profile_notes=[],
    clinician_note=engine.ClinicianNote(chief_complaint="Six weeks of tiredness with breathlessness on exertion and hair loss.",
                                        considerations="Iron deficiency, hypothyroidism, vitamin B12 deficiency."),
    specialty="general", tests=[
        engine.SuggestedTest(id="cbc", why="Shows anaemia."), engine.SuggestedTest(id="ferritin", why="Shows how much iron you have stored."),
        engine.SuggestedTest(id="tsh", why="Checks for an underactive thyroid."), engine.SuggestedTest(id="b12", why="Often low on a vegetarian diet.")])

_PRESSURE_TALK = [
    ("My ankles are swollen in the evening", ""),
    ("Both, and it's gone by morning", "Is it one ankle or both, and does it go away overnight?"),
    ("No, nothing like that", "Do you have any chest pain or trouble breathing?"),
    ("My blood pressure tablet, for two months", "Do you take any medicines, and since when?"),
]
_PRESSURE = engine.Summary(
    headline="The blood pressure tablet may be causing the swelling", urgency="routine",
    explanation="Swelling of both ankles that is gone by morning is a common side effect of amlodipine. It is usually harmless, "
                "but a doctor should confirm it.",
    possibilities=[engine.Possibility(name="Side effect of amlodipine", fit="strong", why="It affects both ankles and started after the tablet.", sources=[])],
    do=["Raise your legs in the evening", "Walk a little every hour"], avoid=["Stopping the tablet on your own"], food_and_drink=["Less salt"],
    watch_for=["Swelling in one leg only, with pain", "Trouble breathing", "Chest pain"], who_to_see="The doctor who prescribed the tablet",
    when_to_go="Mention it within the next two weeks.", questions_for_doctor=["Is there another tablet that suits me better?"], profile_notes=[],
    clinician_note=engine.ClinicianNote(chief_complaint="Evening swelling of both ankles for some weeks, on amlodipine.",
                                        considerations="Amlodipine-related oedema."),
    specialty="cardiology", tests=[])
