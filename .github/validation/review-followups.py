import hashlib
import json
import os
from pathlib import Path
import subprocess

pr = os.environ["REVIEW_PR"]
root = Path.cwd()
evidence = Path(os.environ["RUNNER_TEMP"]) / ("review-followup-" + pr)
evidence.mkdir()
(evidence / "driver.py").write_bytes(Path(__file__).read_bytes())
cases = {
    "1395": ("@linger/teamhub-cli", ["src/connector-figma-instances.test.ts", "src/connector-behavior.test.ts"]),
    "1400": ("@linger/node-services", ["tests/memory/wiki-index.test.ts"]),
    "1401": ("@linger/node-services", ["tests/llm-wiki/wiki-initialization.llm-wiki.test.ts"]),
}
package, files = cases[pr]
def run(label):
    report = evidence / (label + ".json")
    command = ["pnpm", "--filter", package, "exec", "vitest", "run", *files,
               "--reporter=json", "--outputFile=" + str(report)]
    result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    (evidence / (label + ".log")).write_text(result.stdout)
    print(result.stdout)
    data = json.loads(report.read_text())
    assertions = [case for suite in data["testResults"] for case in suite["assertionResults"]]
    assert assertions, data
    return result.returncode, data, assertions

code, data, assertions = run("current")
assert code == 0 and data["success"], (code, data)
assert all(case["status"] == "passed" for case in assertions), assertions
receipt = {"pr": pr, "source": os.environ["SOURCE_HEAD"], "tree": os.environ["SOURCE_TREE"],
           "files": files, "passed": len(assertions), "failed": 0, "skipped": 0,
           "driver_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
if pr == "1400":
    source = root / "apps/node-services/src/memory/wiki-index.ts"
    original = source.read_bytes()
    old = b'"memory.wiki_projection_failed"'
    assert original.count(old) == 1
    try:
        source.write_bytes(original.replace(old, b'"memory.wiki_projection_unreported"'))
        code, data, controls = run("changed-event-counterexample")
        assert code == 1 and not data["success"], (code, data)
        failed = [case for case in controls if case["status"] == "failed"]
        assert len(controls) == len(assertions) == 7
        assert len(failed) == 1, failed
        assert failed[0]["title"] == "keeps reconciling reports when one subject's Wiki projection cannot be written", failed
        failure = "\n".join(failed[0]["failureMessages"])
        assert "AssertionError:" in failure and "to match object" in failure, failure
        assert "wiki-index.test.ts:406:53" in failure, failure
        print("TELEMETRY_COUNTEREXAMPLE " + json.dumps(failed[0]))
        assert all(case["status"] in ("passed", "failed") for case in controls)
        receipt["counterexample"] = {"failed": 1, "passed": 6, "skipped": 0, "title": failed[0]["title"]}
    finally:
        source.write_bytes(original)
subprocess.run(["git", "diff", "--exit-code"], check=True)
subprocess.run(["git", "diff", "--cached", "--exit-code"], check=True)
(evidence / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
print("REVIEW_RECEIPT " + json.dumps(receipt))
