# shellcheck shell=bash disable=SC2034
# Shared helpers for the rails-security-audit scripts. Source, do not run.
# Works with bash 3.2 (macOS /bin/bash): no associative arrays.

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CACHE_DIR="${RAILS_SECURITY_AUDIT_CACHE:-$HOME/.cache/rails-security-audit}"
export PATH="$CACHE_DIR/bin:$HOME/.local/bin:$HOME/go/bin:$PATH"

if [ -t 1 ]; then
  BOLD=$(tput bold); RED=$(tput setaf 1); GREEN=$(tput setaf 2); YELLOW=$(tput setaf 3); BLUE=$(tput setaf 4); RESET=$(tput sgr0)
else
  BOLD=""; RED=""; GREEN=""; YELLOW=""; BLUE=""; RESET=""
fi

banner() { printf '\n%s%s==> %s%s\n' "$BOLD" "$BLUE" "$*" "$RESET"; }
warn() { printf '%s%s%s\n' "$YELLOW" "$*" "$RESET" >&2; }
die() { printf '%s%s%s\n' "$RED" "$*" "$RESET" >&2; exit 2; }
have() { command -v "$1" >/dev/null 2>&1; }

# init_out DIR — make the report folder and start summary.tsv.
init_out() {
  /bin/mkdir -p "$1"
  OUT="$(cd "$1" && pwd)"
  SUMMARY="$OUT/summary.tsv"
  [ -f "$SUMMARY" ] || printf 'tool\tstatus\texit\tseconds\treport\n' >"$SUMMARY"
}

# record TOOL STATUS EXIT SECONDS REPORT
record() { printf '%s\t%s\t%s\t%s\t%s\n' "$@" >>"$SUMMARY"; }

# skip TOOL REASON — a tool that did not run. Always say why.
skip() {
  warn "skip $1: $2"
  record "$1" "skipped" "-" "0" "$2"
}

# run TOOL REPORT CMD... — run a scanner, never abort the batch.
# Most scanners exit non-zero when they find something, so a non-zero exit
# is "ran" (read the report), not "failed". stdout+stderr go to REPORT.log.
run() {
  local tool="$1" report="$2"; shift 2
  banner "$tool"
  local start end code
  start=$(date +%s)
  "$@" >"$OUT/$tool.log" 2>&1
  code=$?
  end=$(date +%s)
  tail -n 5 "$OUT/$tool.log"
  # No report: file missing, or empty with an error exit. Empty + exit 0 is a clean result.
  if [ -n "$report" ] && { [ ! -e "$report" ] || { [ ! -s "$report" ] && [ "$code" -ne 0 ]; }; }; then
    record "$tool" "no-report" "$code" "$((end - start))" "$OUT/$tool.log"
    warn "$tool wrote no report (exit $code). Read $OUT/$tool.log."
  else
    record "$tool" "ran" "$code" "$((end - start))" "${report:-$OUT/$tool.log}"
  fi
}

print_summary() {
  banner "Summary ($SUMMARY)"
  column -t -s "$(printf '\t')" "$SUMMARY"
}
