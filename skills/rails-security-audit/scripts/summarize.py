"""Count findings by severity in every report a rails-security-audit run wrote.

Usage: python3 -I summarize.py REPORT_DIR [REPORT_DIR ...]

Reads JSON / JSONL / SARIF reports by file name. Prints one line per report.
Counts are for triage order only; read the report itself before you call
anything a finding. Unknown files are listed with "unparsed".
"""

import collections
import json
import pathlib
import sys


def load(path):
    text = path.read_text(errors="replace").strip()
    if not text:
        return None
    if path.suffix == ".jsonl":
        return [json.loads(line) for line in text.splitlines() if line.strip().startswith("{")]
    return json.loads(text)


def brakeman(d):
    return [w.get("confidence", "?") for w in d.get("warnings", [])]


def bundle_audit(d):
    return [(r.get("advisory") or {}).get("criticality") or "unknown" for r in d.get("results", [])]


def rubocop(d):
    return [o["severity"] for f in d.get("files", []) for o in f.get("offenses", [])]


def semgrep(d):
    return [r["extra"].get("severity", "?") for r in d.get("results", [])]


def cvss_bucket(score):
    try:
        n = float(score)
    except (TypeError, ValueError):
        return "unknown"
    return "CRITICAL" if n >= 9 else "HIGH" if n >= 7 else "MEDIUM" if n >= 4 else "LOW"


def osv(d):
    out = []
    for res in d.get("results") or []:
        for pkg in res.get("packages", []):
            for g in pkg.get("groups", []) or [{}] * len(pkg.get("vulnerabilities", [])):
                out.append(cvss_bucket(g.get("max_severity")))
    return out


def trivy(d):
    out = []
    for r in d.get("Results") or []:
        out += [v.get("Severity", "?") for v in r.get("Vulnerabilities") or []]
        out += ["secret:" + s.get("Severity", "?") for s in r.get("Secrets") or []]
        out += ["misconfig:" + m.get("Severity", "?") for m in r.get("Misconfigurations") or [] if m.get("Status") != "PASS"]
    return out


def gitleaks(d):
    # One line appears once per commit that touched it. Count each file+rule+line once.
    unique = {(x.get("File"), x.get("RuleID"), x.get("StartLine")) for x in d or []}
    return [rule for _, rule, _ in unique]


def trufflehog(d):
    return ["verified" if x.get("Verified") else "unverified" for x in d]


def sarif(d):
    return [r.get("level", "warning") for run in d.get("runs", []) for r in run.get("results", [])]


def zap(d):
    return [a.get("riskdesc", "?").split(" ")[0] for s in d.get("site", []) for a in s.get("alerts", [])]


def nuclei(d):
    return [x.get("info", {}).get("severity", "?") for x in d]


def ffuf(d):
    return ["status:" + str(r.get("status")) for r in d.get("results", [])]


def testssl(d):
    items = d.get("scanResult", [{}])[0] if isinstance(d, dict) else d
    if isinstance(items, dict):
        items = [f for v in items.values() if isinstance(v, list) for f in v]
    return [f.get("severity") for f in items if f.get("severity") not in (None, "OK", "INFO", "DEBUG")]


def checkov(d):
    reports = d if isinstance(d, list) else [d]
    return [(c.get("severity") or "unrated") for r in reports for c in r.get("results", {}).get("failed_checks", [])]


def prowler(d):
    return [x.get("severity", "?") for x in d if x.get("status_code") == "FAIL"]


def observatory(d):
    if "error" in d:
        return ["error"]
    tests = d.get("tests", {})
    return ["grade:" + str(d.get("scan", {}).get("grade"))] + [
        "fail:" + k for k, v in tests.items() if not v.get("pass")
    ]


PARSERS = [
    ("brakeman", brakeman), ("bundle-audit", bundle_audit), ("rubocop", rubocop),
    ("semgrep", semgrep), ("osv-scanner", osv), ("trivy", trivy), ("gitleaks", gitleaks),
    ("trufflehog", trufflehog), ("codeql", sarif), ("zap", zap), ("nuclei", nuclei),
    ("ffuf", ffuf), ("testssl", testssl), ("checkov", checkov), ("prowler", prowler),
    ("observatory", observatory),
]


def main(dirs):
    for root in map(pathlib.Path, dirs):
        for path in sorted(root.rglob("*")):
            if path.suffix not in (".json", ".jsonl", ".sarif") or "codeql-db" in path.parts:
                continue
            parser = next((fn for prefix, fn in PARSERS if path.name.startswith(prefix)), None)
            rel = path.relative_to(root)
            if parser is None:
                print(f"{rel}: unparsed")
                continue
            try:
                data = load(path)
                counts = collections.Counter(parser(data) if data is not None else [])
            except Exception as e:  # noqa: BLE001 - a broken report must not stop the summary
                print(f"{rel}: parse error ({type(e).__name__}: {e})")
                continue
            total = sum(counts.values())
            detail = ", ".join(f"{k}={v}" for k, v in counts.most_common())
            print(f"{rel}: {total}" + (f" ({detail})" if detail else ""))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
