"""Smoke-test the downloadable Windows launcher in an isolated folder."""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
from urllib.request import urlopen


def main():
    if os.name != "nt":
        raise SystemExit("This verification requires Windows.")
    root = Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory(prefix="FutureMe launcher ") as directory:
        work = Path(directory)
        shutil.copy2(root / "Start-FutureMe.cmd", work)
        shutil.copy2(root / "dist" / "FutureMe.cjs", work)
        env = os.environ.copy()
        for key in (
            "NODE_ENV", "FUTUREME_ORIGIN", "OPENAI_API_KEY", "OPENAI_MODEL",
            "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
        ):
            env.pop(key, None)
        db = work / "isolated.sqlite"
        env.update(PORT="0", FUTUREME_DB=str(db))
        log = work / "launcher.log"
        with log.open("wb") as output:
            process = subprocess.Popen(
                ["cmd.exe", "/d", "/c", "Start-FutureMe.cmd", "--headless"],
                cwd=work, env=env, stdin=subprocess.DEVNULL,
                stdout=output, stderr=subprocess.STDOUT,
            )
            try:
                deadline = time.monotonic() + 30
                while time.monotonic() < deadline:
                    raw = log.read_text(encoding="utf-8", errors="replace")
                    match = re.search(r"http://127\.0\.0\.1:(\d+)/", raw)
                    if match:
                        assert "Test billing only. No money is collected." in raw, raw
                        with urlopen(match.group(0) + "healthz", timeout=5) as response:
                            assert json.load(response) == {"ok": True}
                        assert db.is_file()
                        print("Windows downloadable launcher passed isolated health check")
                        return
                    if process.poll() is not None:
                        raise RuntimeError(f"Launcher exited early: {raw}")
                    time.sleep(0.2)
                raise RuntimeError("Launcher did not become ready: " +
                                   log.read_text(encoding="utf-8", errors="replace"))
            finally:
                if process.poll() is None:
                    subprocess.run(
                        ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                        capture_output=True, check=True,
                    )
                    process.wait(timeout=10)


if __name__ == "__main__":
    main()
