---
name: rails-security-audit
description: Security audit of a Ruby on Rails app with scanners plus manual review. Covers code (Brakeman, Semgrep, CodeQL), dependencies and git-history secrets, DAST against a running app (ZAP, Nuclei, ffuf), and servers and cloud (nmap, TLS, Lynis, Trivy image, Checkov, Prowler). Use when asked to security-audit, pentest, or scan a Rails app, or to install these scanners.
---

# Rails security audit

Scripts are in `scripts/` next to this file. Call them by absolute path. Run them from the Rails root. Each script prints its options with `--help`.

Reports go to `<rails root>/tmp/security-audit/<timestamp>/<phase>/`. Each phase folder has `summary.tsv`: one line per tool with status, exit code, and report path. A scanner that finds issues exits non-zero. In the summary that is status `ran`, not a failure.

## Safety rules

These apply to every phase that sends traffic to a remote target.

- You must get the user's approval for each remote target before you scan it. State the URL or host, the phase, and the mode.
- Run active scans (`scan-dast.sh --mode active`, sqlmap, ffuf, fuzzers) against staging only. They create junk records, send email, and can lock accounts.
- Production checks must stay passive or read-only: `scan-dast.sh --mode passive`, `scan-infra.sh`, and `lynis-remote.sh`.
- Check the host's penetration-testing policy first. AWS, GCP, and Azure allow most tests on your own resources. CDNs and WAFs (Cloudflare, CloudFront with AWS WAF) can rate-limit or block the scanner's IP. A blocked scan looks like a clean scan, so read the logs for 403 and 429 responses.
- Reports can hold secret fragments. Keep them under `tmp/` (git-ignored). Gitleaks runs with `--redact`. TruffleHog writes raw secrets: run it only when the user asks, and delete `trufflehog.jsonl` after triage.
- Do not paste secret values into chat, commits, or tickets. Refer to a secret by file, commit, and rule id.

## Workflow

```mermaid
flowchart TD
  S[1. Scope] --> I[2. Install tools]
  I --> C[3. Static scans]
  C --> M[4. Manual review]
  I --> D[5. DAST: staging active, prod passive]
  I --> N[6. Servers and cloud]
  M --> R[7. Triage and report]
  D --> R
  N --> R
```

### 1. Scope

Ask the user which phases to run and collect the targets:

- Rails root (default: current directory).
- Staging URL, and a session cookie or `Authorization` header for a test user. The scan must run as a signed-in user to reach most of the app.
- Production host name (passive checks only).
- Container image reference, IaC folder, AWS profile, and SSH destinations for Lynis.

Done when every target has an environment label (staging or production) and the user approved it.

### 2. Install tools

```sh
scripts/install-tools.sh --check          # what is present
scripts/install-tools.sh code dast infra  # install the groups you need
```

The script tries Homebrew, then pipx, `go install`, apt, or a direct download into `~/.cache/rails-security-audit/bin`. The scan scripts add that folder to `PATH`. Done when the script exits 0, or you told the user which tools are missing and which checks that removes.

### 3. Static scans

```sh
scripts/scan-code.sh .                    # brakeman, bundle-audit, ruby-audit, rubocop security cops,
                                          # semgrep, osv-scanner, trivy fs, gitleaks (redacted)
scripts/scan-code.sh . --with-codeql      # add CodeQL taint analysis (10-40 min)
scripts/scan-code.sh . --history-range "--since=2026-01-01"   # limit the secret scan
```

Run `scan-code.sh` in the background. Gitleaks scans branches, remotes, and tags by default. It skips tool snapshot refs such as `refs/t3/checkpoints`: on a repo with 1,000 of those, `--history-range --all` ran for more than 30 minutes. The first audit of a repo must scan the full default range. Later audits can pass `--history-range "--since=<last audit date>"`.

Also run the app's own security gates. Look in `justfile`, `bin/`, `Rakefile`, and the CI workflows for brakeman, rubocop security configs (for example `.rubocop-security.yml`), `audit-ci`, or a `security-scan` recipe. The app's gates hold its tuned ignore lists. The scripts already read `config/brakeman.ignore`, `.bundler-audit.yml`, `.trivyignore(.yaml)`, `.gitleaks.toml`, and `.semgrepignore`.

Add app-specific Semgrep rules (for example "every route must call authorize") as YAML files in `config/semgrep/`. `scan-code.sh` loads every file there.

### 4. Manual review

Read [`references/manual-review.md`](references/manual-review.md) and work through all five sections. Use the `rails-*` Semgrep hits from step 3 as a starting list.

Done when every entry point has an authorization verdict, every `permit` list has been read, and every search in the reference has a classified result: safe (with the reason) or a finding.

### 5. DAST

```sh
# staging, as a signed-in user
scripts/scan-dast.sh --target https://staging.example.com --mode active --confirm-not-production \
  --header "Cookie: _app_session=..." --ajax

# production, passive only
scripts/scan-dast.sh --target https://app.example.com --mode passive
```

Passive mode runs the ZAP baseline (spider and passive rules), Nuclei without intrusive templates, and a header dump. Active mode adds the ZAP full scan, Nuclei fuzz templates, and ffuf route discovery.

A session cookie expires. If ZAP reports mostly sign-in pages, get a fresh cookie and run again.

sqlmap confirms one suspected injection point. It is not a blanket scan. Use it only on a parameter that step 3 or 4 flagged, on staging:

```sh
sqlmap -u 'https://staging.example.com/things?sort=name' -p sort --cookie '_app_session=...' --batch --level 2 --risk 1
```

### 6. Servers and cloud

```sh
scripts/scan-infra.sh --host app.example.com                    # nmap, testssl.sh, sslyze, headers, Observatory
scripts/scan-infra.sh --image <registry>/<app>:latest --platform linux/arm64
scripts/scan-infra.sh --iac infra/                              # checkov
scripts/scan-infra.sh --aws-profile <profile> [--scoutsuite]    # prowler (15-60 min)
scripts/lynis-remote.sh ubuntu@host [-- ssh options]            # Lynis on each host (needs sudo)
```

Run nmap from outside the network. Look for open database, Redis, Elasticsearch, SSH-from-anywhere, and admin ports. For Kamal apps, take the image name and hosts from `config/deploy.yml`. For hosts behind SSM, pass the `ProxyCommand` after `--`.

### 7. Triage and report

1. Run `python3 -I scripts/summarize.py tmp/security-audit/<timestamp>` for severity counts per report.
2. Read every report listed in each `summary.tsv`. Read the `.log` for any tool with status `no-report` or `skipped`.
3. Give each finding one verdict: confirmed, false positive (with the reason), or needs owner input.
4. Merge duplicates. Brakeman, Semgrep, and CodeQL often flag the same line. OSV-Scanner and Trivy report the same CVE.
5. For each dependency finding, find out if the package ships to production. A dev-only or test-only package (build tools, test runners, a sub-project lockfile) ranks lower than a runtime gem or browser bundle package.
6. Write `tmp/security-audit/<timestamp>/REPORT.md`:
   - Scope: targets, environments, phases run, tools skipped and why.
   - Findings, most severe first: title, severity, location (file:line, URL, or host:port), evidence, impact, fix.
   - False positives, one line each, so the next audit can add them to the ignore files.
   - Coverage gaps: what this audit did not test.

Done when every report in every `summary.tsv` has been read and every finding has a verdict.

## Tools without a script

- **Burp Suite Professional**: licensed GUI tool for manual tests of sign-in, sessions, and IDOR. Proxy the browser through Burp as user A, then replay requests with user B's session. The Autorize extension automates the A/B swap. Suggest it to the user for the IDOR list from step 4.
- **Ruzzy** (Trail of Bits fuzzer): needs a hand-written harness per target and a clang toolchain. Use it only when the app has its own parser, file-format handling, or a native gem. See https://github.com/trailofbits/ruzzy.
