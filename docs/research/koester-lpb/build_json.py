"""Builds packages/domain/src/lpb/koester.json from koester_lpb_tables.xlsx (the only source of the values).

Run from the repository root: python docs/research/koester-lpb/build_json.py
Needs openpyxl. Blank cells in the book stay null; nothing is filled in.
"""

import json
import re
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[3]
XLSX = ROOT / "docs/research/koester-lpb/koester_lpb_tables.xlsx"
OUT = ROOT / "packages/domain/src/lpb/koester.json"

# Stable id for each category name as the book prints it.
IDS = {
    "Abduction": "abduction", "Aircraft": "aircraft", "Angler": "angler", "ATV": "atv", "Autistic": "autistic",
    "Camper": "camper", "Caver": "caver", "Child (1-3)": "child-1-3", "Child (4-6)": "child-4-6",
    "Child (7-9)": "child-7-9", "Child (10-12)": "child-10-12", "Child/Youth (13-15)": "youth-13-15",
    "Climber": "climber", "Dementia (Alzheimer's)": "dementia", "Despondent": "despondent",
    "Gatherer": "gatherer", "Hiker": "hiker", "Horseback Rider": "horseback-rider", "Hunter": "hunter",
    "Mental Illness": "mental-illness", "Mental Retardation (Intellectual Disability)": "intellectual-disability",
    "Mountain Biker": "mountain-biker", "Other": "other", "Runner": "runner", "Skier-Alpine": "skier-alpine",
    "Skier-Nordic": "skier-nordic", "Snowboarder": "snowboarder", "Snowmobiler": "snowmobiler",
    "Snowshoer": "snowshoer", "Substance Abuse": "substance-abuse", "Urban Entrapment": "urban-entrapment",
    "Vehicle": "vehicle", "Water-Related": "water-related", "Worker": "worker",
}
NUMBER = re.compile(r"\d+(\.\d+)?")


def number(text):
    """The value as a float, or None when the cell is blank or not a plain number (kept as raw text)."""
    if text is None:
        return None
    match = NUMBER.fullmatch(str(text).rstrip("%").strip())
    return float(match.group()) if match else None


def key(row):
    return (IDS[row["category"]], row["subgroup"], row["climate"], row["terrain"])


def main():
    wb = openpyxl.load_workbook(XLSX, read_only=True)
    head = None
    rows = []
    for values in wb["Tables"].iter_rows(values_only=True):
        if head is None:
            head = values
            continue
        rows.append(dict(zip(head, values)))
    categories = []
    for values in list(wb["Categories"].iter_rows(values_only=True))[1:]:
        name, cases, pdf_page, printed_page, pages, _tables, _rows, note = values
        categories.append({"id": IDS[name], "nameEn": name, "casesInBook": cases, "firstPrintedPage": printed_page,
                           "firstPdfPage": pdf_page, "printedPages": pages, "note": note})
    tables = {"distanceKm": {}, "findLocation": {}, "scenario": {}}
    names = {"distance_km": "distanceKm", "find_location": "findLocation", "scenario": "scenario"}
    for row in rows:
        target = names.get(row["table"])
        # Some categories print miles and km side by side in one table ("distance"): the km rows are the same as a
        # "distance_km" table. Without them ten categories (autistic, climber, worker...) had no distance table.
        if row["table"] == "distance" and row["variant"] == "km":
            target = "distanceKm"
        if target is None:
            continue
        entry = tables[target].setdefault(key(row), {
            "category": IDS[row["category"]], "subgroup": row["subgroup"], "climate": row["climate"],
            "terrain": row["terrain"], "printedPage": row["printed_page"], "pdfPage": row["pdf_page"],
            "values": {}, "raw": {},
        })
        label = row["row"]
        missing = row["missing_in_book"] == "yes"
        value = None if missing else number(row["value"])
        if label == "n" and value is not None and value != int(value):
            value = None  # a case count is whole: the book's 0.3 is a probable misprint, kept as raw text
        entry["values"][label] = value
        if not missing and value is None and row["value"] is not None:
            entry["raw"][label] = str(row["value"])
    data = {
        "source": "Koester, Lost Person Behavior (dbS Productions, 2008), chapter 8 tables, transcribed from page images; "
                  "digits not independently double-checked. null = blank in the book. Percent tables are 0-100.",
        "categories": categories,
        "distanceKm": list(tables["distanceKm"].values()),
        "findLocation": list(tables["findLocation"].values()),
        "scenario": list(tables["scenario"].values()),
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: " + ", ".join(f"{k} {len(v)}" for k, v in data.items() if isinstance(v, list)))


if __name__ == "__main__":
    main()
