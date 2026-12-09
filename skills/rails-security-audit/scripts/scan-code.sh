#!/usr/bin/env bash
# Static scans of a Rails app: code, dependencies, and git history secrets.
# Reads only the local checkout. Sends nothing to the app or its servers.
#
#   scan-code.sh [APP_DIR] [--out DIR] [--with-codeql] [--with-trufflehog] [--verify-secrets]
#                [--history-range "GIT LOG OPTIONS"]
#
#   APP_DIR            Rails root (default: current directory)
#   --out DIR          report folder (default: APP_DIR/tmp/security-audit/<timestamp>/code)
#   --with-codeql      build CodeQL databases and run the security-extended
#                      suites (slow: 10-40 minutes on a large app)
#   --with-trufflehog  also scan git history with TruffleHog. Its JSON holds
#                      the RAW secret values, so the report is sensitive.
#   --verify-secrets   let TruffleHog test found credentials against the
#                      provider APIs (sends each secret to its provider)
#   --history-range O  git log options for the secret scans, e.g. "--since=2026-01-01"
#                      or "v1.2.0..HEAD". Default: "--branches --remotes --tags".
#                      The default skips tool snapshot refs (refs/t3/*, refs/codex/*,
#                      stash). Pass "--all" to scan them too; that can take hours.
#
# Tools: brakeman, bundle-audit, ruby-audit, rubocop (Security + Rails/OutputSafety),
# semgrep (registry rulesets + this skill's custom rules), osv-scanner,
# trivy fs, gitleaks (redacted), and the optional tools above.
# A missing tool is skipped and recorded in summary.tsv.
set -uo pipefail
source "$(dirname "$0")/lib.sh"

APP_DIR="."
OUT_ARG=""
WITH_CODEQL=0
WITH_TRUFFLEHOG=0
VERIFY=0
HISTORY="--branches --remotes --tags"
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT_ARG="$2"; shift ;;
    --with-codeql) WITH_CODEQL=1 ;;
    --with-trufflehog) WITH_TRUFFLEHOG=1 ;;
    --verify-secrets) VERIFY=1 ;;
    --history-range) HISTORY="$2"; shift ;;
    -h|--help) sed -n '2,26p' "$0"; exit 0 ;;
    -*) die "unknown option: $1" ;;
    *) APP_DIR="$1" ;;
  esac
  shift
done

APP_DIR="$(cd "$APP_DIR" && pwd)" || die "no such folder: $APP_DIR"
[ -f "$APP_DIR/Gemfile.lock" ] || die "$APP_DIR has no Gemfile.lock. Pass the Rails root."
init_out "${OUT_ARG:-$APP_DIR/tmp/security-audit/$(date +%Y%m%d-%H%M%S)/code}"
cd "$APP_DIR" || exit 1

if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && ! git check-ignore -q "$OUT"; then
  warn "WARNING: $OUT is not git-ignored. Reports can hold secret fragments. Do not commit them."
fi
echo "App:     $APP_DIR"
echo "Reports: $OUT"

in_lock() { grep -qE "^    $1 \(" Gemfile.lock; }

# --- Brakeman ------------------------------------------------------------
# Uses config/brakeman.ignore when present, so known false positives stay hidden.
if in_lock brakeman; then
  run brakeman "$OUT/brakeman.json" bundle exec brakeman -q --no-pager --no-exit-on-warn --no-exit-on-error -f json -o "$OUT/brakeman.json"
elif have brakeman; then
  run brakeman "$OUT/brakeman.json" brakeman -q --no-pager --no-exit-on-warn --no-exit-on-error -f json -o "$OUT/brakeman.json"
else skip brakeman "not installed"; fi

# --- bundler-audit + ruby_audit -----------------------------------------
# bundle-audit reads .bundler-audit.yml (ignore list) from the app root.
if have bundle-audit; then
  bundle-audit update >/dev/null 2>&1
  run bundle-audit "$OUT/bundle-audit.json" bundle-audit check --format json --output "$OUT/bundle-audit.json"
else skip bundle-audit "not installed"; fi

# The ruby-audit launcher requires bundler/setup, which loads the APP's
# Gemfile and then cannot find ruby_audit. Load the library directly.
if gem list -i ruby_audit >/dev/null 2>&1; then
  run ruby-audit "" ruby -rruby_audit -e 'RubyAudit::CLI.start(ARGV)' check
else skip ruby-audit "not installed"; fi

# --- RuboCop security cops ----------------------------------------------
# Own config, so the app's style config and plugins do not interfere.
if have rubocop && gem list -i rubocop-rails >/dev/null 2>&1; then
  run rubocop-security "$OUT/rubocop-security.json" rubocop --config "$SKILL_DIR/config/rubocop-security.yml" --format json --out "$OUT/rubocop-security.json"
else skip rubocop-security "rubocop or rubocop-rails not installed"; fi

# --- Semgrep -------------------------------------------------------------
# Registry rulesets need network to download rules. The code stays local
# (--metrics=off). Semgrep honors .gitignore and .semgrepignore.
if have semgrep; then
  run semgrep "$OUT/semgrep.json" semgrep scan --metrics=off --quiet \
    --config p/ruby --config p/secrets --config p/default \
    --config "$SKILL_DIR/config/semgrep" \
    --exclude 'tmp' --exclude 'log' --exclude 'coverage' --exclude 'vendor' --exclude '.worktrees' \
    --json --output "$OUT/semgrep.json" .
else skip semgrep "not installed"; fi

# --- OSV-Scanner + Trivy (dependencies, secrets, misconfig) -------------
if have osv-scanner; then
  run osv-scanner "$OUT/osv-scanner.json" osv-scanner scan source --recursive --format json --output-file "$OUT/osv-scanner.json" .
else skip osv-scanner "not installed"; fi

if have trivy; then
  ignore=()
  for f in .trivyignore.yaml .trivyignore; do [ -f "$f" ] && ignore=(--ignorefile "$f") && break; done
  run trivy-fs "$OUT/trivy-fs.json" trivy fs --quiet --scanners vuln,secret,misconfig \
    --skip-dirs '**/node_modules' --skip-dirs tmp --skip-dirs log --skip-dirs coverage --skip-dirs .worktrees \
    ${ignore[@]+"${ignore[@]}"} --format json --output "$OUT/trivy-fs.json" .
else skip trivy-fs "not installed"; fi

# --- Secrets in git history ---------------------------------------------
# --redact keeps secret values out of the report. .gitleaks.toml and
# .gitleaksignore in the app root are read when present.
if ! git rev-parse --git-dir >/dev/null 2>&1; then skip gitleaks "not a git repository"
elif have gitleaks; then
  # Files over 2 MB are generated docs or binaries; scanning them is most of the cost.
  run gitleaks "$OUT/gitleaks.json" gitleaks git --redact --no-banner --max-target-megabytes 2 \
    --log-opts "$HISTORY" --report-format json --report-path "$OUT/gitleaks.json" .
else skip gitleaks "not installed"; fi

if [ "$WITH_TRUFFLEHOG" = 1 ]; then
  if have trufflehog; then
    verify=(--no-verification)
    [ "$VERIFY" = 1 ] && verify=("--results=verified,unknown")
    warn "trufflehog ignores --history-range; it scans every branch"
    run trufflehog "$OUT/trufflehog.jsonl" sh -c 'url="file://$1"; shift; trufflehog git "$url" --json --no-update "$@" >"$0"' \
      "$OUT/trufflehog.jsonl" "$APP_DIR" "${verify[@]}"
    warn "trufflehog.jsonl holds RAW secret values. Delete it after triage."
  else skip trufflehog "not installed"; fi
fi

# --- CodeQL (optional, slow) --------------------------------------------
if [ "$WITH_CODEQL" = 1 ]; then
  if have codeql; then
    langs=ruby
    if [ -f package.json ] || compgen -G '*/package.json' >/dev/null; then langs="ruby,javascript-typescript"; fi
    db="$OUT/codeql-db"
    run codeql-create "" codeql database create "$db" --db-cluster --language="$langs" --source-root . --overwrite
    for lang in ${langs//,/ }; do
      [ -d "$db/$lang" ] || { skip "codeql-$lang" "database not built (see codeql-create.log)"; continue; }
      pack=$lang; [ "$lang" = javascript-typescript ] && pack=javascript
      run "codeql-$lang" "$OUT/codeql-$lang.sarif" codeql database analyze "$db/$lang" \
        "codeql/$pack-queries:codeql-suites/$pack-security-extended.qls" --download \
        --format sarif-latest --output "$OUT/codeql-$lang.sarif"
    done
  else skip codeql "not installed"; fi
fi

print_summary
echo
echo "Next: python3 -I $SKILL_DIR/scripts/summarize.py $OUT"
