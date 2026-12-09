import hashlib
import json
import os
from pathlib import Path
import subprocess

root = Path.cwd()
evidence = Path(os.environ["RUNNER_TEMP"]) / "figma-filename-regression"
evidence.mkdir()
(evidence / "driver.py").write_bytes(Path(__file__).read_bytes())
files = ["src/connector-figma-instances.test.ts", "src/connector-behavior.test.ts"]
title = "exports instance and plain Figma nodes to separate normalized filenames"

def run(label):
    report = evidence / (label + ".json")
    command = ["pnpm", "--filter", "@linger/teamhub-cli", "exec", "vitest", "run",
               *files, "--reporter=json", "--outputFile=" + str(report)]
    result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True)
    (evidence / (label + ".log")).write_text(result.stdout)
    print(result.stdout)
    data = json.loads(report.read_text())
    cases = [case for suite in data["testResults"] for case in suite["assertionResults"]]
    return result.returncode, data, cases

code, data, cases = run("current")
assert code == 0 and data["success"], (code, data)
assert len(cases) == 90 and all(case["status"] == "passed" for case in cases), cases
source = root / "apps/teamhub-cli/src/connector-figma.ts"
original = source.read_bytes()
normalization = b'.replaceAll(";", "_")'
assert original.count(normalization) == 1
try:
    source.write_bytes(original.replace(normalization, b""))
    code, data, controls = run("without-semicolon-normalization")
    assert code == 1 and not data["success"], (code, data)
    assert len(controls) == 90
    failed = [case for case in controls if case["status"] == "failed"]
    assert len(failed) == 1 and failed[0]["title"] == title, failed
    assert all(case["status"] in ("passed", "failed") for case in controls)
    messages = "\n".join(failed[0]["failureMessages"])
    assert "I1-2;3-4.png" in messages and "I1-2_3-4.png" in messages, messages
finally:
    source.write_bytes(original)
subprocess.run(["git", "diff", "--exit-code"], check=True)
subprocess.run(["git", "diff", "--cached", "--exit-code"], check=True)
receipt = {"source": os.environ["SOURCE_HEAD"], "tree": os.environ["SOURCE_TREE"],
           "passed": 90, "failed": 0, "skipped": 0,
           "counterexample": {"passed": 89, "failed": 1, "skipped": 0, "title": title},
           "provider_boundary": "existing fixture fetch adapter; no live Figma or Composio calls",
           "driver_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
(evidence / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
print("FIGMA_FILENAME_RECEIPT " + json.dumps(receipt))
