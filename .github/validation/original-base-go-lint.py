import json
import os
from pathlib import Path
import re
import subprocess

base = os.environ["BASE"]
assert base == "cb45f4302c6998cee1a6786f8fd3c3a6fd2249f8"
assert subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() == base
expected = json.loads((Path(os.environ["RUNNER_TEMP"]) / "expected-go-diagnostics.json").read_text())
sources = {
    "1392": "c0576176162986ca461b0cedb17d470061834288",
    "1403": "c94662f5669cb78b2b9d44a2d18fc62b4243a6fb",
    "1407": "1ed074bba902497a1b3b73c5101202689e8dafd9",
}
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
receipts = []
for path in paths:
    original = subprocess.check_output(["git", "rev-parse", f"{base}:{path}"], text=True).strip()
    for pr, source in sources.items():
        actual = subprocess.check_output(["git", "rev-parse", f"{source}:{path}"], text=True).strip()
        assert actual == original, (pr, path, original, actual)
    receipts.append({"path": path, "base_and_all_three_sources": original})
print(json.dumps({"unchanged_lint_and_remaining_gate_inputs": receipts}, indent=2), flush=True)
print(subprocess.check_output(["go", "version"], text=True), flush=True)
result = subprocess.run(
    ["make", "-C", "apps/teamhub", "lint-go-daemon", f"BASE={base}"],
    text=True,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
)
raw = result.stdout
(Path(os.environ["RUNNER_TEMP"]) / "original-base-go-lint.log").write_text(raw)
print(raw, flush=True)
clean = re.sub(r"\x1b\[[0-9;]*m", "", raw)
actual = []
for line in clean.splitlines():
    match = re.search(r"(?:apps/computer/local-daemon/)?(internal/[^\n]+\.go:\d+:\d+: .+ \([a-z0-9-]+\))$", line)
    if match:
        actual.append("apps/computer/local-daemon/" + match.group(1))
actual.sort()
assert result.returncode == 2, result.returncode
assert actual == expected, {"expected": expected, "actual": actual}
assert "17 issues:" in clean
report = {
    "base": base,
    "original_command": ["make", "-C", "apps/teamhub", "lint-go-daemon", f"BASE={base}"],
    "exit_code": result.returncode,
    "exact_existing_diagnostic_count": len(actual),
    "diagnostics": actual,
    "unchanged_inputs": receipts,
    "note": "The original Go lint failed on the unmodified base. This is diagnostic evidence, not a passing make check.",
}
(Path(os.environ["RUNNER_TEMP"]) / "original-base-go-lint.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2), flush=True)
assert subprocess.check_output(["git", "status", "--porcelain"], text=True) == ""
