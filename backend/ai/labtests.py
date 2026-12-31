"""Common lab tests: what each shows, how to prepare, and where to book. The model may only suggest tests from here."""
import json
import re
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).parent / "knowledge" / "tests.json"


@lru_cache(maxsize=1)
def _data() -> tuple[dict[str, dict], dict]:
    raw = json.loads(_FILE.read_text(encoding="utf-8"))
    tests = {}
    for test in raw["tests"]:
        tests[test["id"]] = {**test, "_match": re.compile(test["match"], re.I)}
    return tests, raw["places"]


def ids() -> list[str]:
    return list(_data()[0])


def public(test: dict, **more) -> dict:
    return {"id": test["id"], "name": test["name"], "group": test["group"], "sample": test["sample"], "prep": test["prep"],
            "what": test["what"], "home": test.get("home", True), **more}


def catalogue() -> list[dict]:
    return [public(t) for t in _data()[0].values()]


def get(test_id: str) -> dict | None:
    return _data()[0].get(test_id)


def places(country: str | None) -> list[dict]:
    return [{"name": name, "url": url} for name, url in _data()[1].get(country or "", [])]


def for_result(result: dict) -> list[dict]:
    """The tests a doctor might order for this result. None in an emergency: the hospital does its own, faster."""
    if result.get("urgency") == "emergency":
        return []
    if "tests" in result:
        return [public(get(t["id"]), why=t["why"]) for t in result["tests"] if get(t["id"])]
    # Results from before the model suggested tests: match on the likely conditions.
    names = [p["name"] for p in result.get("possibilities", []) if p.get("fit") != "less_likely"]
    found = [(name, t) for t in _data()[0].values() for name in names if t["_match"].search(name)]
    unique = {t["id"]: (name, t) for name, t in reversed(found)}
    return [public(t, why=f"Often used when a doctor is considering {name}.") for name, t in list(unique.values())[::-1][:4]]
