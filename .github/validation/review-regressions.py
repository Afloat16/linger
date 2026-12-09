import json
import os
from pathlib import Path
import subprocess
import sys

pr = os.environ["REVIEW_PR"]
source = os.environ["SOURCE_HEAD"]
output = Path(os.environ["RUNNER_TEMP"]) / ("review-proof-" + pr)
output.mkdir(exist_ok=True)
cases = {
    "1392": {
        "package": "@linger/teamhub-cli",
        "test": "src/connector-thread-storage.test.ts",
        "production": "apps/teamhub-cli/src/connector-pages.ts",
        "before": "return { rows, ...(token ? { next: { token } } : {}) };",
        "after": "return { rows };",
        "total": 3,
        "failed": 1,
        "names": ["continues a provider page without writing private thread storage"],
    },
    "1403": {
        "package": "@linger/node-services",
        "test": "tests/memory/pocket-note-source.test.ts",
        "production": "apps/node-services/src/memory/search/source-store.ts",
        "before": """      if (
        existing.present &&
        (!existing.source || !sameIdentity(existing.source.identity, identity))
      )
        throw new Error("Invalid Pocket Note source destination identity");
""",
        "after": "",
        "total": 7,
        "failed": 2,
        "names": ["keeps the same Agent's note when the 'tenant' does not match", "keeps the same Agent's note when the 'owner' does not match"],
    },
    "1407": {
        "package": "@linger/node-services",
        "test": "tests/memory/session-facts.postgres.test.ts",
        "production": "apps/node-services/src/memory/graph-visualization.ts",
        "before": "fact.occurred_start <= ${localDate()}::date",
        "after": "fact.occurred_start <= CURRENT_DATE",
        "total": 18,
        "failed": 1,
        "names": ["includes today's business event while the database is on an earlier day"],
    },
}
case = cases[pr]
assert os.geteuid() != 0, "The read-only fixture needs a real non-root runner"
if pr == "1407":
    assert os.environ.get("MEMORY_CHUNK_TEST_DATABASE_URL"), "PostgreSQL is required"

def run(label, expected_failures):
    report = output / (label + ".json")
    result = subprocess.run([
        "pnpm", "--filter", case["package"], "exec", "vitest", "run", case["test"],
        "--no-file-parallelism", "--maxWorkers=1", "--reporter=default", "--reporter=json",
        "--outputFile=" + str(report),
    ], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    (output / (label + ".log")).write_text(result.stdout)
    print(result.stdout, flush=True)
    assert report.exists(), label + " did not produce a test report"
    data = json.loads(report.read_text())
    assertions = [item for suite in data["testResults"] for item in suite["assertionResults"]]
    failures = [item for item in assertions if item["status"] == "failed"]
    passed = [item for item in assertions if item["status"] == "passed"]
    assert len(assertions) == case["total"], (label, data)
    assert len(failures) == expected_failures, (label, failures)
    assert len(passed) == case["total"] - expected_failures, (label, assertions)
    assert data.get("numPendingTests", 0) == 0, (label, data)
    if expected_failures:
        assert result.returncode != 0, "The mutant must fail"
        assert sorted(item["title"] for item in failures) == sorted(case["names"]), failures
        failure_text = 'promise resolved "undefined" instead of rejecting' if pr == "1403" else "AssertionError"
        assert all(failure_text in "\n".join(item.get("failureMessages", [])) for item in failures), failures
    else:
        assert result.returncode == 0, "The candidate must pass"
        assert data["success"] is True, data
    print(json.dumps({"pr": pr, "source": source, "label": label, "passed": len(passed), "failed": len(failures)}), flush=True)

run("candidate", 0)
production = Path(case["production"])
original = production.read_text()
assert original.count(case["before"]) == 1, "Counterexample must change exactly the reviewed behavior"
try:
    production.write_text(original.replace(case["before"], case["after"], 1))
    run("counterexample", case["failed"])
finally:
    production.write_text(original)
subprocess.run(["git", "diff", "--exit-code"], check=True)
print("Production source restored byte-for-byte after the focused counterexample", flush=True)
