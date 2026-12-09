import json
import os
from pathlib import Path
import re
import subprocess

temp = Path(os.environ["RUNNER_TEMP"])
source = os.environ["SOURCE_HEAD"]
base = os.environ["BASE"]
paths = [
    "apps/computer/local-daemon",
    "apps/teamhub/Makefile",
    "apps/teamhub/.golangci.doc-comments.yml",
    "apps/teamhub/go.mod",
    "apps/teamhub/go.sum",
    ".golangci.yml",
    "Makefile",
    ".node-version",
    ".github/actions/setup/action.yml",
    "apps/computer/run-test.sh",
]
inputs = []
for path in paths:
    before = subprocess.check_output(["git", "rev-parse", f"{base}:{path}"], text=True).strip()
    after = subprocess.check_output(["git", "rev-parse", f"{source}:{path}"], text=True).strip()
    assert before == after, (path, before, after)
    inputs.append({"path": path, "base_and_candidate": after})
raw = (temp / "main-import-make-check.log").read_text()
status = int((temp / "main-import-make-check.status").read_text())
expected = json.loads((temp / "expected-go-diagnostics.json").read_text())
clean = re.sub(r"\x1b\[[0-9;]*m", "", raw)
actual = []
for line in clean.splitlines():
    match = re.search(r"(?:apps/computer/local-daemon/)?(internal/[^\n]+\.go:\d+:\d+: .+ \([a-z0-9-]+\))$", line)
    if match:
        actual.append("apps/computer/local-daemon/" + match.group(1))
actual.sort()
assert status == 2, status
assert actual == expected and len(actual) == 17, {"expected": expected, "actual": actual}
assert "17 issues:" in clean
assert "Failed Tests" not in clean
report = {
    "source": source,
    "base": base,
    "original_make_check_exit_code": status,
    "existing_diagnostic_count": len(actual),
    "diagnostics": actual,
    "go_inputs_unchanged_from_current_main": inputs,
    "prior_exact_diagnostic_receipt": "https://github.com/Afloat16/linger/actions/runs/48314154252/job/148338929963",
    "note": "The original selected gate remains failed; the matching base diagnostics are identified, and the interrupted original commands run separately.",
}
(temp / "main-import-go-diagnostic.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
