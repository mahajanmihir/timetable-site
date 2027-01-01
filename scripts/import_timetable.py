"""Import the first-year timetable. Run with python3 scripts/import_timetable.py."""
import argparse
import json
import posixpath
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
TYPES = {"L": "Lecture", "T": "Tutorial", "P": "Practical"}
COURSE = re.compile(r"([A-Z]{3}\d{3}(?:/[A-Z]{3}\d{3})*)\s*([LTP])")
SHEETS = ("FIRST YEAR A", "FIRST YEAR B")


def position(address):
    letters, digits = re.fullmatch(r"([A-Z]+)(\d+)", address).groups()
    column = 0
    for letter in letters:
        column = column * 26 + ord(letter) - 64
    return int(digits), column


def clock(minutes):
    return f"{minutes // 60:02}:{minutes % 60:02}"


def read_sheet(archive, path, strings):
    tree = ET.fromstring(archive.read(path))
    grid = {}
    for cell in tree.findall(".//{*}sheetData/{*}row/{*}c"):
        addr = cell.get("r")
        value = cell.findtext("{*}v", "")
        if cell.get("t") == "s":
            value = strings[int(value)]
        elif cell.get("t") == "inlineStr":
            value = "".join(t.text or "" for t in cell.findall(".//{*}t"))
        if value.strip():
            grid[position(addr)] = (value.strip(), addr)
    for merge in tree.findall(".//{*}mergeCell"):
        first, last = merge.get("ref").split(":")
        r, c = position(first)
        if (r, c) in grid:
            bottom, right = position(last)
            for y in range(r, bottom + 1):
                for x in range(c, right + 1):
                    grid[y, x] = grid[r, c]
    return grid


def mappings(grid):
    for (r, c), (batch, addr) in sorted(grid.items()):
        if r not in (6, 7) or not re.fullmatch(r"1[A-Z]\d+[A-Z]", batch):
            continue
        if (r, c) != position(addr):
            continue
        tutorial = grid[r - 1, c][0]
        lecture = grid[r - 2, c][0]
        if not (re.fullmatch(r"1[A-Z]\d+", lecture) and tutorial.startswith(lecture)
                and tutorial[len(lecture):].isdigit() and batch[:-1] == lecture):
            raise ValueError(f"Inconsistent batch headers at {addr}")
        yield c, dict(lectureGroup=lecture, tutorialGroup=tutorial, practicalBatch=batch)


def sessions(grid, col, sheet, names, issues, batch):
    result = []
    for day_index, day in enumerate(DAYS):
        previous = None
        for slot in range(14):
            row = 8 + day_index * 28 + slot * 2
            minute = 480 + slot * 50
            value, addr = grid.get((row, col), ("", ""))
            match = COURSE.fullmatch(value)
            eligible = day != "Saturday" and minute < 1030
            def issue(reason, exclude=False):
                issues[(sheet, addr, value, reason, eligible and exclude)].add(batch)
            if not match:
                if previous and previous["end"] == clock(minute) and value and not re.search(r"U[A-Z]{2}\d", value) and previous["type"] in ("Practical", "Tutorial") and len(previous["sourceCells"]) == 1:
                    previous["end"] = clock(minute + 50)
                    previous["sourceCells"].append(addr)
                elif value:
                    unknown = bool(re.search(r"[A-Z]{3}\d", value))
                    issue("Unrecognised subject or class type" if unknown else "Unattached text", unknown)
                previous = None
                continue
            code, kind = match.groups()
            if code not in names:
                issue("Subject absent from the approved list", True)
            anchor = position(addr)[1]
            room = grid.get((row + 1, anchor), (None,))[0]
            # Some practicals put LAB first and the room in the following row.
            if room == "LAB":
                continuation = grid.get((row + 2, anchor), ("",))[0]
                room = continuation if re.fullmatch(r"[A-Z]+[0-9]+", continuation) else None
            if not room:
                issue("Room missing")
            entry = dict(day=day, start=clock(minute), end=clock(minute + 50),
                         code=code, subject=names.get(code), type=TYPES[kind],
                         room=room, sourceCells=[addr])
            if previous and previous["end"] == entry["start"] and all(previous[k] == entry[k] for k in ("code", "type", "room")):
                previous["end"] = entry["end"]
                previous["sourceCells"].append(addr)
            else:
                result.append(entry)
                previous = entry
    return result


def collect(workbook, names):
    raw, issues = {}, defaultdict(set)
    with ZipFile(workbook) as archive:
        strings = ["".join(t.text or "" for t in el.findall(".//{*}t"))
                   for el in ET.fromstring(archive.read("xl/sharedStrings.xml"))]
        rels = {e.get("Id"): e.get("Target") for e in ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))}
        sheets = {e.get("name"): rels[next(v for k, v in e.attrib.items() if k.endswith("}id"))]
                  for e in ET.fromstring(archive.read("xl/workbook.xml")).findall(".//{*}sheet")}
        for sheet in SHEETS:
            target = sheets[sheet]
            path = target.lstrip("/") if target.startswith("/") else posixpath.normpath(posixpath.join("xl", target))
            grid = read_sheet(archive, path, strings)
            for col, mapping in mappings(grid):
                batch = mapping["practicalBatch"]
                if batch in raw:
                    raise ValueError(f"Duplicate batch {batch}")
                raw[batch] = dict(**mapping, sheet=sheet, sessions=sessions(grid, col, sheet, names, issues, batch))
    return raw, issues


def build(workbook):
    names = dict(re.findall(r"^([A-Z]{3}\d{3}) (.+)$", (ROOT / "AGENTS.md").read_text(), re.M))
    raw, issues = collect(workbook, names)
    excluded = defaultdict(list)
    lines = ["# Import notes", "", "Only unresolved codes in Monday–Friday sessions starting before 17:10 exclude a batch. Subject names come from AGENTS.md.", "", "## Source cells", ""]
    for (sheet, addr, value, reason, blocks), batches in sorted(issues.items()):
        detail = f"{sheet} {addr} ({value}) — {reason}"
        lines.append(f"- {detail}. Affected: {', '.join(sorted(batches))}.")
        if blocks:
            for batch in batches:
                excluded[batch].append(f"{sheet} {addr} ({value})")
    lines.extend(["", "## Excluded practical batches", ""])
    for batch, reasons in sorted(excluded.items()):
        lines.append(f"- {batch} — " + ", ".join(reasons))
    batches = [dict(b, sessions=[s for s in b["sessions"] if s["day"] != "Saturday" and s["start"] < "17:10"])
               for key, b in raw.items() if key not in excluded]
    lines.extend(["", f"Included {len(batches)} of {len(raw)} practical batches. Excluded {len(excluded)}.", "",
                  "Future attendance statuses are Present, Absent and Proxy. Count (Present + Proxy) / (Present + Absent + Proxy) × 100 using published sessions only."])
    return raw, {"timezone": "Asia/Kolkata", "batches": batches}, "\n".join(lines) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", nargs="?", type=Path, default=ROOT / "timetable.xlsx")
    parser.add_argument("--output", type=Path, default=ROOT / "data")
    args = parser.parse_args()
    _, timetable, notes = build(args.workbook)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "timetable.json").write_text(json.dumps(timetable, indent=2) + "\n")
    (args.output / "problems.md").write_text(notes)
