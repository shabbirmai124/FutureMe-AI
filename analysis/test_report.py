import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from report import HERE, ROOT, calculate


class ReportTests(unittest.TestCase):
    def test_example_matches_checked_in_report(self):
        rows = calculate(ROOT / "examples/example.json")
        with (HERE / "sample.csv").open(encoding="utf-8", newline="") as f:
            saved = list(csv.reader(f))[1:]
        self.assertEqual(saved, [list(map(str, row)) for row in rows])
        self.assertEqual(rows[151], ["Course", 50, 170000, 48000, 1, 0, 0])

    def test_long_horizon_deficit_and_growth(self):
        data = json.loads((ROOT / "examples/example.json").read_text())
        data.update(months=60, opening=-12000, incomeBps=275, spendingBps=450)
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "input.json"
            source.write_text(json.dumps(data))
            rows = calculate(source)
        self.assertEqual(len(rows), 303)
        self.assertTrue(all(r[5] >= 12000 for r in rows))

    def test_failed_import_does_not_create_report(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "output.csv"
            source = Path(folder) / "invalid.json"
            source.write_text("{}")
            proc = subprocess.run([sys.executable, str(HERE / "report.py"),
                                   str(source), "--output", str(output)],
                                  capture_output=True)
            self.assertNotEqual(proc.returncode, 0)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
