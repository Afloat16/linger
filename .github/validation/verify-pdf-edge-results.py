import json
import os
import re
from pathlib import Path

root = Path(os.environ["RUNNER_TEMP"])
mode = os.environ["MODE"]
report = json.loads((root / f"pdf-edge-{mode}.json").read_text())
cases = [case for suite in report["testResults"] for case in suite["assertionResults"]]
failed = [case for case in cases if case["status"] == "failed"]
passed = [case for case in cases if case["status"] == "passed"]
receipt = {
    "source": os.environ["SOURCE_HEAD"],
    "mode": mode,
    "exit": int(os.environ["FOCUSED_STATUS"]),
    "total": len(cases),
    "failed": [{"title": case["title"], "messages": case["failureMessages"]} for case in failed],
    "passed": [case["title"] for case in passed],
}
print(json.dumps(receipt, indent=2))
assert len(cases) == report["numTotalTests"] == 17
assert len(cases) == len(failed) + len(passed)
assert report["numFailedTestSuites"] == (1 if mode == "before" else 0)
if mode == "before":
    assert receipt["exit"] == 1 and report["success"] is False
    assert len(failed) == 5 and len(passed) == 12
    expected = {
        "AssertionError: expected 'Note:Indented body line' to be 'Note:\\nIndented body line' // Object.is equality",
        "AssertionError: expected 'Note:Confidential footer' to be 'Note:\\nConfidential footer' // Object.is equality",
        "AssertionError: expected '$100.00Subtotal' to be '$100.00\\nSubtotal' // Object.is equality",
        "AssertionError: expected 'Note:Figure caption' to be 'Note:\\nFigure caption' // Object.is equality",
        "AssertionError: expected 'Note:Page body' to be 'Note:\\nPage body' // Object.is equality",
    }
    actual = set()
    for case in failed:
        assert len(case["failureMessages"]) == 1
        message = re.sub(r"\x1b\[[0-9;]*m", "", case["failureMessages"][0])
        actual.add(message.splitlines()[0])
    assert actual == expected, {"expected": sorted(expected), "actual": sorted(actual)}
else:
    assert receipt["exit"] == 0 and report["success"] is True
    assert not failed and len(passed) == 17
(root / f"pdf-edge-{mode}-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
