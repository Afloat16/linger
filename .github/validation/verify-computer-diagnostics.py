import json
import os
from pathlib import Path
import re

root = Path(os.environ["RUNNER_TEMP"])
raw = (root / "computer-original.log").read_text()
status = int((root / "computer-original.status").read_text().strip())
clean = re.sub(r"\x1b\[[0-9;]*m", "", raw)
expected = json.loads((root / "expected-go-diagnostics.json").read_text())
actual = []
for line in clean.splitlines():
    match = re.search(r"(?:apps/computer/local-daemon/)?(internal/[^\n]+\.go:\d+:\d+: .+ \([a-z0-9-]+\))$", line)
    if match:
        actual.append("apps/computer/local-daemon/" + match.group(1))
actual.sort()
assert status == 2, status
assert actual == expected and len(actual) == 17, {"expected": expected, "actual": actual}
assert "17 issues:" in clean
assert "32 passed" in clean and "1 skipped (33)" in clean
assert "Failed Tests" not in clean
report = {
    "source": os.environ["SOURCE_HEAD"],
    "original_command": "make check-computer",
    "exit_code": status,
    "computer_test_results": {"passed": 32, "skipped": 1},
    "exact_existing_go_diagnostic_count": len(actual),
    "diagnostics": actual,
    "baseline_receipt": "https://github.com/Afloat16/linger/actions/runs/48314154252/job/148338929963",
    "note": "The original gate remains failed. This only identifies the unchanged base diagnostics; subsequent original commands run separately.",
}
(root / "computer-original-diagnostics.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
