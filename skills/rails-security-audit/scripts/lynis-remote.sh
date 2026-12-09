#!/usr/bin/env bash
# Run a Lynis host-hardening audit on a Linux server over SSH.
#
#   lynis-remote.sh SSH_DEST [--out DIR] [-- extra ssh options...]
#
#   SSH_DEST   user@host, or an ~/.ssh/config alias. For SSM hosts pass
#              the ProxyCommand after "--", e.g.
#              lynis-remote.sh ubuntu@i-0abc -- -o "ProxyCommand=aws ssm start-session --target %h --document-name AWS-StartSSHSession --parameters portNumber=%p"
#
# What it does on the host: copies the Lynis checkout from
# ~/.cache/rails-security-audit/lynis to /tmp/lynis-audit, runs
# "sudo lynis audit system", copies the report back, and deletes /tmp/lynis-audit.
# Lynis only reads; it changes no settings. It needs passwordless sudo.
set -uo pipefail
source "$(dirname "$0")/lib.sh"

DEST="${1:-}"; [ -n "$DEST" ] && shift || die "usage: lynis-remote.sh SSH_DEST [--out DIR] [-- ssh options]"
OUT_ARG=""; SSH_OPTS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT_ARG="$2"; shift ;;
    --) shift; SSH_OPTS=("$@"); break ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done
[ -x "$CACHE_DIR/lynis/lynis" ] || die "no Lynis checkout. Run: install-tools.sh infra"

safe_name=$(printf '%s' "$DEST" | tr -c 'A-Za-z0-9._-' '_')
init_out "${OUT_ARG:-./tmp/security-audit/$(date +%Y%m%d-%H%M%S)/lynis-$safe_name}"
ssh_cmd=(ssh -o BatchMode=yes -o ConnectTimeout=20 ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "$DEST")

banner "copy lynis to $DEST:/tmp/lynis-audit"
tar -C "$CACHE_DIR" --exclude .git -czf - lynis | "${ssh_cmd[@]}" 'rm -rf /tmp/lynis-audit && mkdir -p /tmp/lynis-audit && tar -xzf - -C /tmp/lynis-audit' \
  || die "copy failed"

# Lynis refuses to run as root from files that root does not own, so chown first.
run lynis "" "${ssh_cmd[@]}" '
  cd /tmp/lynis-audit/lynis
  sudo chown -R 0:0 /tmp/lynis-audit
  sudo ./lynis audit system --quick --no-colors --report-file /tmp/lynis-audit/report.dat --logfile /tmp/lynis-audit/lynis.log
'
"${ssh_cmd[@]}" 'sudo cat /tmp/lynis-audit/report.dat' >"$OUT/lynis-report.dat"
"${ssh_cmd[@]}" 'sudo rm -rf /tmp/lynis-audit' || warn "could not delete /tmp/lynis-audit on $DEST"

if [ -s "$OUT/lynis-report.dat" ]; then
  banner "Lynis result"
  grep -E '^hardening_index=' "$OUT/lynis-report.dat"
  echo "warnings:    $(grep -c '^warning\[\]=' "$OUT/lynis-report.dat")"
  echo "suggestions: $(grep -c '^suggestion\[\]=' "$OUT/lynis-report.dat")"
  echo "Read warning[] and suggestion[] lines in $OUT/lynis-report.dat"
else
  warn "no report came back. Read $OUT/lynis.log"
fi
print_summary
