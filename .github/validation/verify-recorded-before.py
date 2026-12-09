from pathlib import Path
import hashlib
import json

directory = Path(__file__).parent
source = directory / "before-original-12-cases.json"
raw = source.read_bytes()
report = json.loads(raw)
expected = {
    "preserves 'separate Form XObject lines'": ("Header lineBody line", "Header line\\nBody line"),
    "preserves 'separate Form XObject columns'": ("LeftBoxRightBox", "LeftBox RightBox"),
    "preserves 'a transformed Form XObject after page\u2026'": ("See diagramFigure label", "See diagram\\nFigure label"),
    "preserves 'backward same-line placement'": ("$1,250.00Total", "$1,250.00 Total"),
    "preserves 'a tight line break after a larger font'": ("TitleBody text", "Title\\nBody text"),
    "preserves 'rotated Form XObject boundaries'": ("RotatedwordsNext line", "Rotated words\\nNext line"),
}
controls = {
    "preserves words and word separators across PDF font changes",
    "preserves 'adjacent Form XObject font fragments'",
    "preserves 'overlapping kerning across fonts'",
    "preserves 'inline superscript font fragments'",
    "preserves 'vertical font fragments'",
    "preserves 'adjacent right-to-left font fragments'",
}
assert report["source"] == "0b39c4273bfc5b2e6ceeabd0d065f115e4d9ba27"
assert report["mode"] == "before" and report["exit"] == "1"
assert report["total"] == 12
assert len(report["failed"]) == 6 and len(report["passed"]) == 6
assert {case["title"] for case in report["failed"]} == set(expected)
assert set(report["passed"]) == controls
for case in report["failed"]:
    actual, wanted = expected[case["title"]]
    assert len(case["messages"]) == 1
    first_line = case["messages"][0].splitlines()[0]
    assert first_line == f"AssertionError: expected '{actual}' to be '{wanted}' // Object.is equality", case
receipt = {
    "source": report["source"],
    "job": "https://github.com/Afloat16/linger/actions/runs/48313622789/job/148337044600",
    "raw_report_sha256": hashlib.sha256(raw).hexdigest(),
    "verified": True,
    "failed_exactly": list(expected),
    "passed_exactly": sorted(controls),
    "total": 12,
    "note": "Revalidated the existing job's original printed JSON; no test execution was repeated. One original wrapper key omitted Vitest's ellipsis in a displayed test title.",
}
(directory / "before-independent-verification.json").write_text(json.dumps(receipt, indent=2) + "\n")
print(json.dumps(receipt))

