"""The Pulse test bench: runs the real summary step on written patient stories and scores the judgement.

    python -m backend.tests.bench.run                     # every story, one a minute
    python -m backend.tests.bench.run --only dengue,pe    # just these
    python -m backend.tests.bench.run --kind niche --out result.json

It uses the live AI models and their free quota (one request per story), so it runs slowly on purpose.
Scores: urgency inside the range a sensible doctor would choose (too high = exaggerating, too low = missing danger),
the expected condition among the possibilities, and no frightening long-shot listed first.
"""
import argparse
import json
import time
from datetime import datetime
from types import SimpleNamespace

from backend.ai import engine, llm

from .cases import CASES

ORDER = engine.URGENCY_ORDER


def _people(case: dict):
    who = dict(case["who"])
    user = SimpleNamespace(country=who.pop("country"), birth_year=datetime.now().year - who.pop("age"), profile=who)
    assessment = SimpleNamespace(search_terms=case["terms"], language="English", red_flags=[], red_flags_dismissed=False)
    talk = [{"role": "assistant", "content": engine.GREETING}]
    for question, answer in case["talk"]:
        if talk[-1]["role"] == "user":
            talk.append({"role": "assistant", "content": question})
        talk.append({"role": "user", "content": answer})
    return user, assessment, talk


def judge(case: dict, result: dict) -> dict:
    urgency = result["urgency"]
    names = [p["name"].lower() for p in result["possibilities"]]
    found = not case["expect"] or any(word in name for word in case["expect"] for name in names)
    alarming = bool(names) and any(word in names[0] for word in case["calm"])
    level = ORDER.index(urgency)
    verdict = "over" if level > ORDER.index(case["hi"]) else "under" if level < ORDER.index(case["lo"]) else "ok"
    return {"id": case["id"], "kind": case["kind"], "urgency": urgency, "range": f"{case['lo']}..{case['hi']}",
            "verdict": verdict, "found": found, "alarming_first": alarming, "possibilities": names,
            "headline": result["headline"]}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--kind", default="")
    parser.add_argument("--pause", type=float, default=50, help="seconds between stories (Groq allows ~8000 tokens a minute)")
    parser.add_argument("--out", default="")
    args = parser.parse_args()
    chosen = [c for c in CASES if (not args.only or c["id"] in args.only.split(",")) and (not args.kind or c["kind"] == args.kind)]

    used = {}
    request = llm._request

    def remember(model, *rest, **named):
        used["model"] = model.name
        return request(model, *rest, **named)
    llm._request = remember

    rows = []
    for n, case in enumerate(chosen):
        if n:
            time.sleep(args.pause)
        user, assessment, talk = _people(case)
        try:
            row = judge(case, engine.summarise(user, assessment, talk))
        except llm.ModelsUnavailable:
            row = {"id": case["id"], "kind": case["kind"], "verdict": "no model", "range": f"{case['lo']}..{case['hi']}"}
        row["model"] = used.get("model", "")
        rows.append(row)
        flag = "" if row["verdict"] == "ok" and row.get("found") and not row.get("alarming_first") else "  <--"
        print(f"{row['id']:18} {row.get('urgency', '-'):10} {row['range']:22} {row['verdict']:6} "
              f"found={row.get('found')} alarming={row.get('alarming_first')} {row['model']}{flag}", flush=True)
        if flag:
            print(f"{'':18} {row.get('possibilities')}", flush=True)

    scored = [r for r in rows if r["verdict"] != "no model"]
    if scored:
        total = len(scored)
        print(f"\n{sum(r['verdict'] == 'ok' for r in scored)}/{total} urgency in range, "
              f"{sum(r['verdict'] == 'over' for r in scored)} too high, {sum(r['verdict'] == 'under' for r in scored)} too low, "
              f"{sum(r['found'] for r in scored)}/{total} expected condition found, "
              f"{sum(r['alarming_first'] for r in scored)} alarming first possibilities")
    if args.out:
        with open(args.out, "w", encoding="utf-8") as out:
            json.dump(rows, out, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
