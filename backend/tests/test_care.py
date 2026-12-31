"""Nearby care: the right kind of place, once each, best first."""
import pytest
from fastapi import HTTPException

from backend.ai import labtests, specialties
from backend.routes import care


def place(name, lat=23.0, lng=72.5, phone=None, **more):
    return {"id": f"{name}{lat}", "name": name, "lat": lat, "lng": lng, "phone": phone, "website": None, "hours": None,
            "address": "", "distance_m": more.pop("d", 100), "emergency": False, "city": "", **more}


def test_repeats_become_one_with_all_details():
    found = care.without_repeats([
        place("Apollo Hospital"), place("The Apollo Hospitals", 23.001, phone="+911"), place("Apollo Hospital", 23.2),
        place("Civil Hospital", 23.0005)])
    assert [(p["name"], p["lat"]) for p in found] == [("Apollo Hospital", 23.0), ("Apollo Hospital", 23.2), ("Civil Hospital", 23.0005)]
    assert found[0]["phone"] == "+911"


def test_small_clinics_are_not_hospitals():
    names = ["Sterling Hospital", "Shah Dental Clinic", "Dr. Patel Clinic", "City Eye Hospital", "Pet Hospital", "Paldi Bus Stand", "Dr.Maulik Patwa"]
    found = care.only_hospitals([place("Memon ENT Hospital"), *(place(n) for n in names), place("Mount Sinai", phone="1")])
    assert [p["name"] for p in found] == ["Sterling Hospital", "Mount Sinai", "Memon ENT Hospital"]
    assert care.only_hospitals([place("Village Clinic")])  # better than an empty list


@pytest.fixture
def map_data(monkeypatch):
    asked = []

    def near(categories, lat, lng):
        asked.append(categories)
        if categories.endswith("cardiology"):
            return [place("Heart Care", phone="1", d=900)]
        return [place("Smile Dental", 23.01), place("Sunrise Clinic", 23.02), place("CIMS Heart Centre", 23.03, d=800),
                place("Metro Diagnostics", 23.04), place("Sterling Hospital", 23.05)]
    monkeypatch.setattr(care, "_near", near)
    return asked


def test_the_right_doctor_comes_first_and_the_wrong_one_not_at_all(person, map_data):
    found = person.get("/care/nearby?kind=doctor&specialty=cardiology&lat=23&lng=72").json()
    names = [p["name"] for p in found]
    assert names[:2] == ["Heart Care", "CIMS Heart Centre"] and "Smile Dental" not in names
    assert [p["match"] for p in found[:3]] == [True, True, False]
    assert person.get("/care/nearby?kind=doctor&specialty=magic&lat=23&lng=72").status_code == 422


def test_one_slow_map_search_does_not_hide_the_other(person, map_data, monkeypatch):
    working = care._near

    def near(categories, lat, lng):
        if "," not in categories:
            raise HTTPException(503, "slow")
        return working(categories, lat, lng)
    monkeypatch.setattr(care, "_near", near)
    r = person.get("/care/nearby", params={"kind": "doctor", "specialty": "dermatology", "lat": 23, "lng": 72})
    assert r.status_code == 200 and r.json()


def test_labs_are_found_by_name(person, map_data):
    assert [p["name"] for p in person.get("/care/nearby?kind=lab&lat=23&lng=72").json()] == ["Metro Diagnostics"]


def test_booking_fits_the_country_and_city(person):
    links = {b["name"]: b["url"] for b in person.get("/care/options?specialty=cardiology&city=Ahmedabad").json()["booking"]}
    assert links["Practo"] == "https://www.practo.com/ahmedabad/cardiologist"
    assert not any(b["name"] == "Practo" for b in specialties.booking("cardiology", "US"))
    assert specialties.booking("cardiology", "ZZ") == []
    assert all(p["url"].startswith("https://") for c in ("IN", "US", "GB") for p in labtests.places(c))


def test_specialty_for_older_results():
    names = {"Angina": "cardiology", "Eczema": "dermatology", "Common cold": "general", "Kidney stones": "urology"}
    for name, key in names.items():
        assert specialties.for_result({"possibilities": [{"name": name, "fit": "strong"}]}) == key, name


def test_no_tests_in_an_emergency():
    iron = [{"name": "Iron deficiency anaemia", "fit": "strong"}]
    assert labtests.for_result({"possibilities": iron, "urgency": "soon"})
    assert labtests.for_result({"possibilities": iron, "urgency": "emergency"}) == []
