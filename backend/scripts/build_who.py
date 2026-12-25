"""Build backend/ai/knowledge/who.json from WHO fact sheets: tropical and common illnesses MedlinePlus covers thinly.

    python -m backend.scripts.build_who

Licence: WHO fact sheets are CC BY-NC-SA 3.0 IGO. They may be used only while Pulse is non-commercial, and every
use credits WHO (each source links to its fact sheet). If Pulse ever charges money, delete who.json: the search
then simply uses MedlinePlus alone.
"""
import html
import json
import re
import time
from pathlib import Path

import httpx

OUT = Path(__file__).parents[1] / "ai" / "knowledge" / "who.json"
BASE = "https://www.who.int/news-room/fact-sheets/detail/"
KEEP = re.compile(r"overview|symptom|sign|diagnos|treat|prevent|cause|transmi|risk|key facts|who is at|clinical|care", re.I)

# slug: (title, other names people and doctors use)
SHEETS = {
    "typhoid": ("Typhoid fever", ["enteric fever", "typhoid", "salmonella typhi", "paratyphoid", "motijhara"]),
    "leptospirosis": ("Leptospirosis", ["rat fever", "weil's disease", "flood fever", "field fever"]),
    "hepatitis-e": ("Hepatitis E", ["hepatitis e", "jaundice", "piliya", "yellow eyes"]),
    "hepatitis-a": ("Hepatitis A", ["hepatitis a", "jaundice", "piliya"]),
    "japanese-encephalitis": ("Japanese encephalitis", ["brain fever", "encephalitis", "je"]),
    "snakebite-envenoming": ("Snakebite", ["snake bite", "snakebite", "saanp", "venom", "cobra", "krait", "viper"]),
    "lymphatic-filariasis": ("Lymphatic filariasis", ["elephantiasis", "filaria", "hathipaon", "swollen leg"]),
    "soil-transmitted-helminth-infections": ("Intestinal worms", ["worms", "hookworm", "roundworm", "whipworm", "pet ke keede", "deworming"]),
    "dengue-and-severe-dengue": ("Dengue", ["dengue", "breakbone fever", "platelets", "severe dengue"]),
    "malaria": ("Malaria", ["malaria", "plasmodium", "chills and fever"]),
    "chikungunya": ("Chikungunya", ["chikungunya", "joint pain fever"]),
    "zika-virus": ("Zika virus", ["zika"]),
    "yellow-fever": ("Yellow fever", ["yellow fever"]),
    "rabies": ("Rabies", ["rabies", "dog bite", "hydrophobia", "monkey bite", "bat bite"]),
    "cholera": ("Cholera", ["cholera", "rice water stool", "acute watery diarrhoea"]),
    "diarrhoeal-disease": ("Diarrhoeal disease", ["diarrhoea", "diarrhea", "loose motions", "dysentery", "ors", "oral rehydration"]),
    "tuberculosis": ("Tuberculosis", ["tb", "tuberculosis", "chronic cough", "night sweats"]),
    "leishmaniasis": ("Leishmaniasis", ["kala-azar", "kala azar", "leishmaniasis", "sandfly"]),
    "scabies": ("Scabies", ["scabies", "itching at night", "khujli"]),
    "climate-change-heat-and-health": ("Heat and health", ["heatstroke", "heat stroke", "heat exhaustion", "heatwave", "loo"]),
    "anaemia": ("Anaemia", ["anaemia", "anemia", "low haemoglobin", "iron deficiency", "khoon ki kami"]),
    "hypertension": ("High blood pressure", ["hypertension", "high blood pressure", "bp"]),
    "diabetes": ("Diabetes", ["diabetes", "sugar", "madhumeh", "high blood sugar"]),
    "influenza-(seasonal)": ("Seasonal flu", ["flu", "influenza"]),
    "measles": ("Measles", ["measles", "khasra"]),
    "mpox": ("Mpox", ["mpox", "monkeypox"]),
    "nipah-virus": ("Nipah virus", ["nipah"]),
    "meningitis": ("Meningitis", ["meningitis", "stiff neck fever"]),
    "sepsis": ("Sepsis", ["sepsis", "blood infection", "septicaemia"]),
    "headache-disorders": ("Headache disorders", ["headache", "migraine", "tension headache", "medication overuse headache"]),
    "low-back-pain": ("Low back pain", ["back pain", "low back pain", "kamar dard"]),
    "oral-health": ("Oral health", ["toothache", "tooth decay", "gum disease", "mouth cancer", "gutka"]),
    "depression": ("Depression", ["depression", "low mood", "sadness"]),
    "anxiety-disorders": ("Anxiety disorders", ["anxiety", "panic", "worry"]),
    "hepatitis-b": ("Hepatitis B", ["hepatitis b", "hbv"]),
    "urinary-tract-infections": ("Urinary tract infections", ["uti", "urine infection", "burning urine"]),
}


def text_of(fragment: str) -> str:
    fragment = re.sub(r"</(p|li|ul|ol)>|<br\s*/?>", "\n", fragment)
    fragment = html.unescape(re.sub(r"<[^>]+>", "", fragment)).replace("\xa0", " ")
    lines = (re.sub(r"\s+", " ", line).strip() for line in fragment.split("\n"))
    return "\n".join(line for line in lines if line)


def sections(page: str) -> list[list[str]]:
    article = re.search(r"<article[^>]*>(.*?)</article>", page, re.S)
    body = article.group(1) if article else page
    parts = re.split(r"<h[23][^>]*>(.*?)</h[23]>", body, flags=re.S)
    found = []
    for heading, content in zip(parts[1::2], parts[2::2]):
        heading = text_of(heading)
        content = text_of(content)
        if KEEP.search(heading) and content:
            found.append([heading, content[:4000]])
    return found


def main() -> None:
    topics = []
    with httpx.Client(headers={"User-Agent": "PulseKnowledgeBuilder/1.0"}, follow_redirects=True, timeout=30) as web:
        for slug, (title, aka) in SHEETS.items():
            response = web.get(BASE + slug)
            time.sleep(1)  # be gentle with WHO's servers
            if response.status_code != 200:
                print(f"skipped {slug}: HTTP {response.status_code}")
                continue
            found = sections(response.text)
            if not found:
                print(f"skipped {slug}: no usable sections")
                continue
            topics.append({"id": f"who-{slug}", "title": f"{title} (WHO)", "url": BASE + slug, "aka": aka,
                           "groups": ["WHO fact sheets"], "sections": found})
            print(f"{slug}: {len(found)} sections")
    OUT.write_text(json.dumps(topics, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"{len(topics)} fact sheets -> {OUT}")


if __name__ == "__main__":
    main()
