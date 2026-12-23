"""Build backend/ai/knowledge/topics.json from the MedlinePlus health-topics XML.

Get the newest "compressed" file from https://medlineplus.gov/xml.html, unzip it, then:
    python -m backend.scripts.build_knowledge path/to/mplus_topics.xml
"""
import html
import json
import re
import sys
from pathlib import Path

from defusedxml import ElementTree

OUT = Path(__file__).parents[1] / "ai" / "knowledge" / "topics.json"
SKIP_GROUPS = {"Health System", "Disasters", "Population Groups", "Personal Health Issues"}


def clean(fragment: str) -> str:
    fragment = re.sub(r"</(p|li|ul|ol|h\d)>|<br\s*/?>", "\n", fragment)
    fragment = html.unescape(re.sub(r"<[^>]+>", "", fragment)).replace("\xa0", " ")
    lines = (re.sub(r"\s+", " ", line).strip() for line in fragment.split("\n"))
    # Drop the closing credit line; every topic is credited to MedlinePlus with its link instead.
    return "\n".join(line for line in lines if line and not re.match(r"^(NIH|CDC|FDA|HHS|Dept)\b.*:", line))


def sections(summary: str) -> list[list[str]]:
    parts = re.split(r"<h3>(.*?)</h3>", summary, flags=re.S)
    pairs = [("", parts[0]), *zip(parts[1::2], parts[2::2])]
    return [[clean(title), text] for title, body in pairs if (text := clean(body))]


def main(source: str) -> None:
    topics = []
    for node in ElementTree.parse(source, forbid_dtd=False).getroot():
        groups = [g.text for g in node.findall("group")]
        if node.get("language") != "English" or (groups and set(groups) <= SKIP_GROUPS):
            continue
        aka = {e.text.strip() for tag in ("also-called", "see-reference") for e in node.findall(tag) if e.text}
        topics.append({
            "id": node.get("id"),
            "title": node.get("title").replace("\xa0", " "),
            "url": node.get("url"),
            "aka": sorted(aka),
            "groups": groups,
            "sections": sections(node.findtext("full-summary") or ""),
        })
    OUT.write_text(json.dumps(topics, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(topics)} topics, {OUT.stat().st_size / 1e6:.1f} MB -> {OUT}")


if __name__ == "__main__":
    main(sys.argv[1])
