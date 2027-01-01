"""Usage: python3 scripts/import_calendar.py calendar.pdf (requires pdfplumber)."""
import json
import re
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]


def extract(path):
    with pdfplumber.open(path) as pdf:
        rows = pdf.pages[0].extract_table()
        # Crop the two legend columns separately to preserve full official names.
        table = pdf.pages[0].find_table()
        legend = next(i for i,row in enumerate(rows) if 'H: Gazetted Holidays' in row)
        left = table.rows[legend+1].cells[7]
        right = table.rows[legend+1].cells[14]
        bottom = table.rows[legend+4].bbox[3]
        text = '\n'.join(pdf.pages[0].crop((a, left[1], b, bottom)).extract_text()
                         for a,b in [(left[0],right[0]),(right[0],table.rows[legend+1].cells[21][0])]) + '\n' 
    events = {}
    for day, reason in re.findall(r'(\d{2}/\d{2}/\d{4})\s*-+\s*([^\n]+?)(?= {3,}|\n)', text):
        stamp = datetime.strptime(day, '%d/%m/%Y').date()
        events[stamp] = ('holiday', ' '.join(reason.split()))
    if not events:
        raise ValueError('Holiday legend missing. Review the new layout.')
    first_month = re.search(r'Week\s*-?\s*1\s*\(([A-Za-z]{3})', rows[1][0])[1]
    first = date(min(events).year, datetime.strptime(first_month, '%b').month, int(rows[3][0]))
    if first.weekday() != 0:
        raise ValueError('Review the first Monday before importing.')
    monday = first
    flagged = set()
    for index, row in enumerate(rows):
        for col, value in enumerate(row):
            if value != 'Mon':
                continue
            label = ''
            for offset in range(6):
                token = rows[index + 1][col + offset]
                label = rows[index + 2][col + offset] if rows[index + 2][col + offset] is not None else label
                stamp = monday + timedelta(days=offset)
                if token != 'X' and int(token.split('-')[0]) != stamp.day:
                    raise ValueError(f'Date alignment failed at {stamp}')
                if token.endswith('-H'):
                    flagged.add(stamp)
                if token.endswith('-NT'):
                    events[stamp] = ('non-teaching', 'Non-Teaching')
                if 'break' in label.lower() and stamp not in events:
                    events[stamp] = ('break', label)
            monday += timedelta(days=7)
    if flagged != {d for d, (kind, _) in events.items() if kind == 'holiday'}:
        raise ValueError('Holiday legend and grid disagree.')
    return {d.isoformat(): {'kind': k, 'reason': r} for d, (k, r) in sorted(events.items())}


if __name__ == '__main__':
    events = extract(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'calendar.pdf')
    (ROOT / 'data/calendar.json').write_text(json.dumps(events, indent=2) + '\n')
    # Apply this generated seed after the schema migration. Re-run after calendar updates.
    values = ",\n".join("('%s','%s')" % (day, e['reason'].replace("'", "''")) for day,e in events.items())
    seed = ("begin;\ninsert into public.daybook_calendar(day,reason) values\n" + values
            + "\non conflict(day) do update set reason=excluded.reason;\ncommit;\n")
    (ROOT / 'supabase/calendar.sql').write_text(seed)
