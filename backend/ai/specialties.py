"""Which kind of doctor fits a result, and where to book one online.

The model picks a specialty from this fixed list while writing the summary; results from before that existed are matched
by keyword. Booking sites are ordinary public websites: Pulse has no deal with any of them.
"""
import re
from typing import Literal

Specialty = Literal[
    "general", "cardiology", "dermatology", "gynaecology", "orthopaedics", "gastroenterology", "neurology", "ent",
    "ophthalmology", "psychiatry", "pulmonology", "urology", "endocrinology", "nephrology", "rheumatology", "dentist",
    "allergy", "infectious", "surgery", "haematology", "oncology"]

# key: (who, short plain description, Geoapify category or None, words in a clinic's name that show it fits,
#       words in a result that point here, Practo page)
_ALL: dict[str, tuple] = {
    "general": ("General physician", "family doctor", "healthcare.clinic_or_praxis.general",
                r"general|family|physician|medical cent|primary care|polyclinic|\bgp\b", None, "general-physician"),
    "cardiology": ("Cardiologist", "heart doctor", "healthcare.clinic_or_praxis.cardiology", r"cardi|heart|hriday",
                   r"heart|cardi|angina|coronary|palpitation|arrhythm|ectopic beat|hypertens|high blood pressure", "cardiologist"),
    "dermatology": ("Dermatologist", "skin specialist", "healthcare.clinic_or_praxis.dermatology", r"\bskin|derma|cosmet",
                    r"dermat|eczema|psoria|acne|rash|scabies|ringworm|tinea|hives|urticaria|skin|shingles|impetigo", "dermatologist"),
    "gynaecology": ("Gynaecologist", "women’s health doctor", "healthcare.clinic_or_praxis.gynaecology",
                    r"gyna?ec|wom[ae]n|matern|obstet|fertil|ladies",
                    r"ovar|pcos|period|menstr|vagin|endometrio|pregnan|miscarr|fibroid|menopaus|candid|thrush", "gynecologist-obstetrician"),
    "orthopaedics": ("Orthopaedic doctor", "bone and joint doctor", "healthcare.clinic_or_praxis.orthopaedics",
                     r"ortho|bone|joint|spine|fracture", r"sprain|strain|fracture|osteoarthr|back pain|sciatica|disc|tendon|carpal|ligament|musculoskeletal|costochond",
                     "orthopedist"),
    "gastroenterology": ("Gastroenterologist", "stomach and digestion doctor", "healthcare.clinic_or_praxis.gastroenterology",
                         r"gastro|digest|liver|stomach|endoscop",
                         r"reflux|gerd|gastritis|ulcer|ibs|irritable bowel|crohn|colitis|gallstone|hepatitis|liver|coeliac|celiac|haemorrhoid|hemorrhoid|constipation",
                         "gastroenterologist"),
    "neurology": ("Neurologist", "brain and nerve doctor", None, r"neuro|brain|nerve|stroke",
                  r"migraine|epilep|seizure|neuropath|parkinson|multiple sclerosis|cluster headache|stroke|\btia\b", "neurologist"),
    "ent": ("ENT specialist", "ear, nose and throat doctor", "healthcare.clinic_or_praxis.otolaryngology",
            r"\bent\b|e\.n\.t|\bear\b|nose|throat|hearing", r"sinus|tonsil|otitis|ear infection|hearing|vertigo|bppv|labyrinth|laryng|rhinitis",
            "ear-nose-throat-ent-specialist"),
    "ophthalmology": ("Eye doctor", "ophthalmologist", "healthcare.clinic_or_praxis.ophthalmology", r"\beye|ophthal|netra|vision|retina",
                      r"conjunctiv|glaucoma|retina|cataract|uveitis|\beye", "ophthalmologist"),
    "psychiatry": ("Mental health professional", "psychiatrist or therapist", "healthcare.clinic_or_praxis.psychiatry",
                   r"psych|mental|mind|counsel|therap", r"anxiety|depress|panic|insomnia|stress disorder|ptsd|bipolar|adhd|ocd|burnout", "psychiatrist"),
    "pulmonology": ("Lung specialist", "pulmonologist", "healthcare.clinic_or_praxis.pulmonology", r"chest|pulmo|lung|respir|asthma",
                    r"asthma|copd|pneumonia|bronch|tubercul|\btb\b|pulmonary|sleep apn", "pulmonologist"),
    "urology": ("Urologist", "urinary and men’s health doctor", "healthcare.clinic_or_praxis.urology", r"uro|kidney stone|andro",
                r"kidney stone|renal colic|prostat|testic|epididym|erectile|varicocele|haematuria", "urologist"),
    "endocrinology": ("Endocrinologist", "hormone and diabetes doctor", "healthcare.clinic_or_praxis.endocrinology", r"endocr|diabet|thyroid|hormon",
                      r"thyroid|diabet|hormon|cushing|addison", "endocrinologist"),
    "nephrology": ("Nephrologist", "kidney doctor", None, r"nephro|kidney|renal|dialys", r"chronic kidney|kidney disease|nephr(it|ot)", "nephrologist"),
    "rheumatology": ("Rheumatologist", "arthritis and joint doctor", "healthcare.clinic_or_praxis.rheumatology", r"rheum|arthrit",
                     r"rheumatoid|lupus|gout|ankylos|fibromyalg|polymyalgia|giant cell", "rheumatologist"),
    "dentist": ("Dentist", "teeth and gums", "healthcare.dentist", r"dent|tooth|teeth|oral|smile", r"tooth|dental|gum|gingiv|wisdom", "dentist"),
    "allergy": ("Allergy specialist", "allergist", "healthcare.clinic_or_praxis.allergology", r"allerg|immuno", r"allerg|anaphyl|hay fever", None),
    "infectious": ("Infectious disease doctor", "or a general physician", None, r"infect|tropical|fever", None, None),
    "surgery": ("General surgeon", "surgeon", None, r"surg", r"hernia|append|abscess|gallbladder|lipoma|breast lump", "general-surgeon"),
    "haematology": ("Blood specialist", "haematologist", None, r"ha?emato|blood", r"leuk|lymphom|thalass|sickle|haemophil|thrombocyt", None),
    "oncology": ("Cancer specialist", "oncologist", None, r"onco|cancer", r"cancer|carcinom|tumou?r|melanom", None),
}

# Shown as "book online". Checked in December 2026. The rest of the world gets a map search.
_BOOKING = {
    "IN": [("Practo", "https://www.practo.com/"), ("Apollo 24|7", "https://www.apollo247.com/specialties"),
           ("eSanjeevani (free, government)", "https://esanjeevani.mohfw.gov.in/")],
    "US": [("Zocdoc", "https://www.zocdoc.com/")],
    "GB": [("NHS: find a GP", "https://www.nhs.uk/nhs-services/gps/"), ("NHS 111 online", "https://111.nhs.uk/")],
    "AU": [("HotDoc", "https://www.hotdoc.com.au/"), ("HealthEngine", "https://healthengine.com.au/")],
    "NZ": [("Healthpoint", "https://www.healthpoint.co.nz/")],
    "CA": [("Medimap", "https://medimap.ca/")],
    "AE": [("Okadoc", "https://www.okadoc.com/en-ae")],
    "PK": [("oladoc", "https://oladoc.com/")],
    "ID": [("Halodoc", "https://www.halodoc.com/")],
    "FR": [("Doctolib", "https://www.doctolib.fr/")],
    "DE": [("Doctolib", "https://www.doctolib.de/")],
    "IT": [("Doctolib", "https://www.doctolib.it/")],
    "ES": [("Doctoralia", "https://www.doctoralia.es/")],
    "BR": [("Doctoralia", "https://www.doctoralia.com.br/")],
}
# Practo has a page per specialty in these cities. Anywhere else a direct link could lead nowhere.
_PRACTO = {"ahmedabad": "ahmedabad", "mumbai": "mumbai", "delhi": "delhi", "new delhi": "delhi", "bengaluru": "bangalore",
           "bangalore": "bangalore", "hyderabad": "hyderabad", "chennai": "chennai", "pune": "pune", "kolkata": "kolkata",
           "gurugram": "gurgaon", "gurgaon": "gurgaon", "noida": "noida", "jaipur": "jaipur", "lucknow": "lucknow",
           "indore": "indore", "surat": "surat", "vadodara": "vadodara", "chandigarh": "chandigarh", "nagpur": "nagpur",
           "coimbatore": "coimbatore", "bhubaneswar": "bhubaneswar"}


def describe(key: str) -> dict:
    who, plain, *_ = _ALL[key]
    return {"key": key, "who": who, "plain": plain}


def everyone() -> list[dict]:
    return [describe(key) for key in _ALL]


def category(key: str) -> str | None:
    return _ALL[key][2]


def fits(key: str, place_name: str) -> bool:
    return bool(re.search(_ALL[key][3], place_name, re.I))


def booking(key: str, country: str | None, city: str = "") -> list[dict]:
    links = []
    for name, url in _BOOKING.get(country or "", []):
        page, town = _ALL[key][5], _PRACTO.get(city.strip().lower())
        if name == "Practo" and page and town:
            url = f"{url}{town}/{page}"
        links.append({"name": name, "url": url})
    return links


def guess(result: dict) -> str:
    """For results written before the model chose a specialty: the first possibility that points somewhere decides."""
    for item in result.get("possibilities", []):
        if item.get("fit") == "less_likely":
            continue
        for key, entry in _ALL.items():
            if entry[4] and re.search(entry[4], item["name"], re.I):
                return key
    return "general"


def for_result(result: dict) -> str:
    key = result.get("specialty")
    return key if key in _ALL else guess(result)
