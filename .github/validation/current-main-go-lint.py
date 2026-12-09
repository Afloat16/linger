import json
import os
from pathlib import Path
import re
import subprocess

base = os.environ["BASE"]
candidate = os.environ["CANDIDATE"]
assert subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() == base
paths = [
    "apps/computer/local-daemon", "apps/teamhub/Makefile",
    "apps/teamhub/.golangci.doc-comments.yml", "apps/teamhub/go.mod",
    "apps/teamhub/go.sum", ".golangci.yml", "Makefile", ".node-version",
    ".github/actions/setup/action.yml", "apps/computer/run-test.sh",
]
inputs = []
for path in paths:
    before = subprocess.check_output(["git", "rev-parse", f"{base}:{path}"], text=True).strip()
    after = subprocess.check_output(["git", "rev-parse", f"{candidate}:{path}"], text=True).strip()
    assert before == after, (path, before, after)
    inputs.append({"path": path, "base_and_candidate": before})
print(json.dumps({"base": base, "candidate": candidate, "identical_inputs": inputs}, indent=2), flush=True)
print(subprocess.check_output(["go", "version"], text=True), flush=True)
result = subprocess.run(
    ["make", "-C", "apps/teamhub", "lint-go-daemon", f"BASE={base}"],
    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
)
temp = Path(os.environ["RUNNER_TEMP"])
(temp / "current-main-go-lint.log").write_text(result.stdout)
print(result.stdout, flush=True)
clean = re.sub(r"\x1b\[[0-9;]*m", "", result.stdout)
diagnostics = []
for line in clean.splitlines():
    match = re.search(r"(?:apps/computer/local-daemon/)?(internal/[^\n]+\.go:\d+:\d+: .+ \([a-z0-9-]+\))$", line)
    if match:
        diagnostics.append("apps/computer/local-daemon/" + match.group(1))
diagnostics.sort()
count = re.search(r"^(\d+) issues:$", clean, re.MULTILINE)
assert result.returncode == 2, result.returncode
assert count and int(count.group(1)) == len(diagnostics) > 0, diagnostics
report = {
    "base": base, "candidate": candidate,
    "original_command": ["make", "-C", "apps/teamhub", "lint-go-daemon", f"BASE={base}"],
    "original_exit_code": result.returncode,
    "actual_diagnostic_count": len(diagnostics),
    "diagnostics": diagnostics, "identical_inputs": inputs,
    "note": "This is the unmodified current base's actual failed lint, not a passing source gate and not an assumption that the older base is unchanged.",
}
(temp / "current-main-go-lint.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2), flush=True)
assert subprocess.check_output(["git", "status", "--porcelain"], text=True) == ""
