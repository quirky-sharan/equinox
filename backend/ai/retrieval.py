"""Finds the MedlinePlus topics and WHO fact sheets that best match someone's symptoms.

This is BM25 keyword search with a lay-language dictionary. It needs no model download, uses little
memory and answers in milliseconds, which is what makes free hosting possible.
"""
import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

_KNOWLEDGE = Path(__file__).parent / "knowledge"
# MedlinePlus (public domain) always; WHO fact sheets (non-commercial licence) when present. See build_who.py.
_LIBRARIES = ("topics.json", "who.json")
_STOP = set(
    "a about after all also am an and any are as at be been being but by can could did do does doing dont for from get "
    "getting got had has have having he her him his how i if im in into is it its ive just like lot make me more much "
    "my no not of on or our really she since so some than that the their them then there these they this to too up us "
    "very was we were what when which while who will with would you your feel feeling feels thing things help need "
    "day days week weeks month months today yesterday now time people may might".split()
)
# Everyday words (English and Hinglish) -> the words MedlinePlus uses.
_LAY = {
    "tummy": "stomach abdominal", "belly": "abdominal stomach", "stomach": "abdominal", "pee": "urine urination",
    "peeing": "urination urine", "piss": "urine", "poop": "stool bowel", "poo": "stool bowel", "puke": "vomiting",
    "puking": "vomiting", "throwing": "vomiting", "threw": "vomiting", "loose": "diarrhea", "motions": "diarrhea",
    "runs": "diarrhea", "period": "menstrual menstruation", "periods": "menstrual menstruation", "heartburn": "reflux gerd",
    "acidity": "reflux heartburn gerd", "gas": "gas indigestion", "sugar": "glucose diabetes", "bp": "blood pressure",
    "dizzy": "dizziness", "spinning": "vertigo dizziness", "lightheaded": "dizziness fainting", "tired": "fatigue",
    "exhausted": "fatigue", "knackered": "fatigue", "itchy": "itching", "itch": "itching", "spots": "rash",
    "bumps": "rash hives", "breathless": "breathing shortness", "wheezing": "wheezing asthma", "wheeze": "asthma",
    "sad": "depression", "anxious": "anxiety", "worry": "anxiety", "worried": "anxiety", "panicking": "panic",
    "sleepless": "insomnia", "snore": "snoring apnea", "snoring": "snoring apnea", "swollen": "swelling edema",
    "runny": "cold allergy", "stuffy": "congestion sinus", "sneezing": "allergy cold", "heel": "heel foot",
    "calf": "leg calf", "hives": "hives", "pounding": "throbbing headache", "burns": "burning", "stiff": "stiffness",
    "hairfall": "hair loss", "balding": "hair loss", "blister": "blisters", "racing": "palpitations heartbeat",
    "bukhar": "fever", "bukhaar": "fever", "tez": "", "dard": "pain", "sar": "headache", "sir": "headache",
    "sardard": "headache", "pet": "abdominal stomach", "khansi": "cough", "khaansi": "cough", "zukam": "cold",
    "ulti": "vomiting", "dast": "diarrhea", "gala": "throat sore", "kamar": "back pain", "peeth": "back pain",
    "chakkar": "dizziness", "kamzori": "fatigue weakness", "saans": "breathing", "seena": "chest", "seene": "chest",
    "khujli": "itching", "sujan": "swelling", "sujhan": "swelling", "neend": "sleep insomnia", "peshab": "urination urine",
    "daant": "tooth", "aankh": "eye", "kaan": "ear", "ghutna": "knee", "ghutne": "knee", "jodo": "joint",
}
# Adults only; and rarer or more frightening topics must match clearly better before they surface.
_GROUP_WEIGHT = {"Symptoms": 1.15, "Cancers": 0.8, "Genetics/Birth Defects": 0.7, "Children and Teenagers": 0.75,
                 "Diagnostic Tests and Screenings": 0.6, "Drug Therapy": 0.6, "Surgery and Rehabilitation": 0.6,
                 # MedlinePlus is written for patients: WHO leads only where it adds something MedlinePlus lacks.
                 "WHO fact sheets": 0.8}
_USEFUL = re.compile(r"symptom|signs|what (is|are)|cause|treat|care|when", re.I)


def _stem(word: str) -> str:
    for suffix in ("iness", "ing", "ies", "ed", "es", "s", "y"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3 and not word.endswith("ss"):
            return word[: -len(suffix)]
    return word


def tokens(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", text.lower().replace("'", ""))
    return [_stem(w) for w in words if w not in _STOP and len(w) > 1]


def _query_weights(text: str) -> Counter:
    weights: Counter = Counter()
    for word in re.findall(r"[a-z0-9]+", text.lower().replace("'", "")):
        if word in _LAY:
            for extra in tokens(_LAY[word]):
                weights[extra] += 0.8
        if word not in _STOP and len(word) > 1:
            weights[_stem(word)] += 1.0
    # Repeating a word ten times should not drown out everything else.
    return Counter({term: min(weight, 2.0) for term, weight in weights.items()})


@dataclass(frozen=True)
class Source:
    id: str
    title: str
    url: str
    excerpt: str


class Index:
    K1, B = 1.4, 0.6

    def __init__(self, topics: list[dict]):
        self.topics = topics
        self.postings: dict[str, list[tuple[int, float]]] = defaultdict(list)
        counts, lengths = [], []
        for topic in topics:
            count: Counter = Counter()
            for term in tokens(topic["title"]):
                count[term] += 5
            for term in tokens(" ".join(topic["aka"])):
                count[term] += 3
            for heading, body in topic["sections"]:
                weight = 2 if re.search(r"symptom|signs", heading, re.I) else 1
                for term in tokens(body):
                    count[term] += weight
            counts.append(count)
            lengths.append(sum(count.values()) or 1)
        average = sum(lengths) / len(lengths)
        frequency = Counter(term for count in counts for term in count)
        for i, count in enumerate(counts):
            norm = self.K1 * (1 - self.B + self.B * lengths[i] / average)
            for term, tf in count.items():
                idf = math.log(1 + (len(topics) - frequency[term] + 0.5) / (frequency[term] + 0.5))
                self.postings[term].append((i, idf * tf * (self.K1 + 1) / (tf + norm)))

    def search(self, text: str, limit: int = 5, sex: str = "", excerpt_chars: int = 900) -> list[Source]:
        scores: dict[int, float] = defaultdict(float)
        for term, weight in _query_weights(text).items():
            for i, score in self.postings.get(term, ()):
                scores[i] += weight * score
        for i in scores:
            groups = self.topics[i]["groups"]
            for group in groups:
                scores[i] *= _GROUP_WEIGHT.get(group, 1)
            if (sex == "male" and "Female Reproductive System" in groups) or (
                sex == "female" and "Male Reproductive System" in groups
            ):
                scores[i] *= 0.2
        best = sorted(scores, key=scores.get, reverse=True)[:limit]
        return [self._source(self.topics[i], excerpt_chars) for i in best if scores[i] > 1]

    @staticmethod
    def _source(topic: dict, limit: int) -> Source:
        useful = [s for s in topic["sections"] if not s[0] or _USEFUL.search(s[0])] or topic["sections"]
        share = max(200, limit // max(1, min(len(useful), 4)))
        text = "\n".join(f"{head} {body[:share]}".strip().replace("\n", " ") for head, body in useful[:4])
        return Source(topic["id"], topic["title"], topic["url"], text[:limit])


@lru_cache(maxsize=1)
def index() -> Index:
    topics = []
    for name in _LIBRARIES:
        path = _KNOWLEDGE / name
        if path.exists():
            topics += json.loads(path.read_text(encoding="utf-8"))
    return Index(topics)
