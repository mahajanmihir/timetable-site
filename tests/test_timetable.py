import json
import unittest
from collections import Counter
from scripts.import_timetable import ROOT, DAYS, build


class TimetableTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw, generated, cls.notes = build(ROOT / "timetable.xlsx")
        cls.saved = json.loads((ROOT / "data/timetable.json").read_text())
        cls.generated = generated
        cls.by_group = {b["tutorialGroup"]: b for b in cls.saved["batches"]}

    def check_class(self, group, day, start, end, code, kind, room, raw=False):
        batch = self.raw[self.by_group[group]["practicalBatch"]] if raw else self.by_group[group]
        found = [(s["end"], s["code"], s["type"], s["room"]) for s in batch["sessions"]
                 if s["day"] == day and s["start"] == start]
        self.assertEqual(found, [(end, code, kind, room)])

    def test_1B17_monday(self):
        self.check_class("1B17", "Monday", "08:50", "09:40", "UCB009", "Lecture", "LP101")

    def test_1B17_wednesday(self):
        self.check_class("1B17", "Wednesday", "11:20", "13:00", "UES013", "Practical", "H221/B105")

    def test_1B17_saturday_raw(self):
        self.check_class("1B17", "Saturday", "10:30", "12:10", "UES103", "Lecture", "LP103", raw=True)

    def test_1A17_wednesday(self):
        self.check_class("1A17", "Wednesday", "08:00", "08:50", "UMA023", "Tutorial", "E310")

    def test_1A17_friday(self):
        self.check_class("1A17", "Friday", "13:50", "15:30", "UPH013", "Practical", "G325")

    def test_batch_mappings_and_exclusions(self):
        self.assertEqual(Counter(b[:2] for b in self.raw),
                         dict.fromkeys(("1A", "1B"), 54) | {"1C": 5, "1D": 5, "1X": 8, "1G": 4, "1J": 2, "1R": 3})
        for batch, data in self.raw.items():
            self.assertEqual(data["lectureGroup"], batch[:-1])
            number = ord(batch[-1]) - ord("A") + 1
            self.assertEqual(data["tutorialGroup"], batch[:-1] + str(number))
        excluded = {b for b in self.raw if b.startswith(("1B5", "1G", "1J", "1R", "1X"))}
        self.assertEqual({b["practicalBatch"] for b in self.by_group.values()}, self.raw.keys() - excluded)
        self.assertEqual(len(self.by_group), len(self.saved["batches"]))

    def test_generated_files(self):
        self.assertEqual(self.saved, self.generated)
        self.assertEqual((ROOT / "data/problems.md").read_text(), self.notes)

    def test_published_sessions(self):
        self.assertEqual(self.saved["timezone"], "Asia/Kolkata")
        for batch in self.by_group.values():
            last_end = {}
            for s in batch["sessions"]:
                self.assertIn(s["day"], DAYS[:5])
                self.assertLess(s["start"], "17:10")
                self.assertLess(s["start"], s["end"])
                self.assertGreaterEqual(s["start"], last_end.get(s["day"], "00:00"))
                last_end[s["day"]] = s["end"]
                self.assertRegex(s["code"], r"^[A-Z]{3}\d{3}$")
                self.assertTrue(s["subject"])
        self.assertTrue(any(s["end"] == "17:10" for s in self.by_group["1B17"]["sessions"]))
