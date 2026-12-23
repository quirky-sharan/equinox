"""Export opted-in assessments as JSONL for improving Pulse. Contains no names, emails or ids.

    python -m backend.scripts.export_training out.jsonl

Free text can still contain identifying details that people typed themselves: review before using it.
"""
import json
import sys

from sqlalchemy import select

from ..db import SessionLocal
from ..models import Assessment


def main(path: str) -> None:
    with SessionLocal() as db, open(path, "w", encoding="utf-8") as out:
        rows = db.scalars(select(Assessment).where(Assessment.status == "completed", Assessment.training_ok.is_(True)))
        total = 0
        for total, a in enumerate(rows, 1):
            out.write(json.dumps({"messages": [{"role": m.role, "content": m.content} for m in a.messages],
                                  "result": a.result, "rating": a.rating}, ensure_ascii=False) + "\n")
    print(f"{total} assessments -> {path}")


if __name__ == "__main__":
    main(sys.argv[1])
