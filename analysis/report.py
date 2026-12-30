"""Generate a local CSV from a FutureMe workspace, cross-checking every row."""
import argparse
import csv
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
NAMES = ("Current path", "Course", "Freelance")


def calculate(source):
    """Pass only integer flows to Rust and compare before writing anything."""
    data = json.loads(subprocess.check_output(
        ["node", str(HERE / "bridge.cjs"), str(source.resolve())], cwd=ROOT
    ))
    lines = "".join(" ".join(map(str, row)) + "\n" for row in data["flows"])
    with tempfile.TemporaryDirectory() as folder:
        exe = Path(folder) / ("forecast.exe" if os.name == "nt" else "forecast")
        subprocess.run(["rustc", "--edition=2021", str(HERE / "src/main.rs"),
                        "-o", str(exe)], check=True)
        raw = subprocess.check_output([str(exe)], input=lines, text=True)
    rows = []
    for index, row in enumerate(csv.reader(raw.splitlines())):
        path, pct, cash, low, month, buffer = map(int, row)
        if (path, pct) != divmod(index, 101):
            raise ValueError("Unexpected path or scenario order")
        expected = data["checks"][pct][path]
        if [cash, low, month, buffer] != [
            expected[k] for k in ("cash", "low", "lowestMonth", "buffer")
        ]:
            raise ValueError(f"Calculation mismatch at path {path}, share {pct}%")
        rows.append([NAMES[path], pct, cash, low, month, buffer, expected["delta"]])
    if len(rows) != 303:
        raise ValueError("Incomplete scenario grid")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path, nargs="?",
                        default=ROOT / "examples/example.json")
    parser.add_argument("--output", type=Path, help="Create a new CSV, or omit to print")
    args = parser.parse_args()
    rows = calculate(args.workspace)
    output = args.output.open("x", encoding="utf-8", newline="") if args.output else sys.stdout
    try:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(["path", "income_percent", "closing_bdt", "lowest_bdt",
                         "lowest_month", "extra_cash_bdt", "vs_current_bdt"])
        writer.writerows(rows)
    finally:
        if args.output:
            output.close()


if __name__ == "__main__":
    main()
