#!/usr/bin/env bash
# Dynamic scans (DAST) of a running app.
#
#   scan-dast.sh --target URL [--mode passive|active] [--header 'Name: value']
#                [--ajax] [--confirm-not-production] [--out DIR]
#
#   --target URL     base URL, e.g. https://staging.example.com
#   --mode passive   (default) ZAP baseline (spider + passive rules), nuclei
#                    without intrusive/fuzz/dos/bruteforce templates, header dump.
#                    Safe for production.
#   --mode active    ZAP full scan (active attacks), nuclei incl. fuzz templates,
#                    ffuf route discovery. Creates junk records, sends email,
#                    can lock accounts. Staging only: needs --confirm-not-production.
#   --header H       send this header on every request, to scan as a signed-in
#                    user. Example: --header "Cookie: _app_session=..."
#                    ZAP uses only the first --header.
#   --ajax           also run the ZAP AJAX spider (for single-page apps)
#   --out DIR        report folder (default: ./tmp/security-audit/<timestamp>/dast)
#
# ZAP runs in docker (ghcr.io/zaproxy/zaproxy:stable). A localhost target is
# rewritten to host.docker.internal for ZAP; the app must accept that Host
# (Rails config.hosts) or ZAP sees only "Blocked host" pages.
#
# sqlmap is not run here: point it at one suspected parameter by hand.
set -uo pipefail
source "$(dirname "$0")/lib.sh"

TARGET=""; MODE=passive; HEADERS=(); AJAX=0; CONFIRM=0; OUT_ARG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="$2"; shift ;;
    --mode) MODE="$2"; shift ;;
    --header) HEADERS+=("$2"); shift ;;
    --ajax) AJAX=1 ;;
    --confirm-not-production) CONFIRM=1 ;;
    --out) OUT_ARG="$2"; shift ;;
    -h|--help) sed -n '2,27p' "$0"; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done
[ -n "$TARGET" ] || die "--target URL is required"
case "$MODE" in passive|active) ;; *) die "--mode must be passive or active" ;; esac
[ "$MODE" = passive ] || [ "$CONFIRM" = 1 ] || die "active mode attacks the target. Run it against staging only, and pass --confirm-not-production."
TARGET="${TARGET%/}"

init_out "${OUT_ARG:-./tmp/security-audit/$(date +%Y%m%d-%H%M%S)/dast}"
chmod a+w "$OUT"   # the ZAP container user must write here
echo "Target:  $TARGET ($MODE)"
echo "Reports: $OUT"

hdr_args() { local flag="$1" h; for h in ${HEADERS[@]+"${HEADERS[@]}"}; do printf '%s\0%s\0' "$flag" "$h"; done; }
read_args() { ARGS=(); while IFS= read -r -d '' x; do ARGS+=("$x"); done < <(hdr_args "$1"); }

# --- Response headers and cookie flags ----------------------------------
read_args -H
run headers "$OUT/headers.txt" sh -c 'curl -sS -o /dev/null -D "$0" "$@"' "$OUT/headers.txt" ${ARGS[@]+"${ARGS[@]}"} "$TARGET/"

# --- ZAP -----------------------------------------------------------------
if have docker && docker info >/dev/null 2>&1; then
  zap_target=$(printf '%s' "$TARGET" | sed -E 's#://(localhost|127\.0\.0\.1)([:/]|$)#://host.docker.internal\2#')
  script=zap-baseline.py; [ "$MODE" = active ] && script=zap-full-scan.py
  env_args=()
  if [ ${#HEADERS[@]} -gt 0 ]; then
    env_args=(-e "ZAP_AUTH_HEADER=${HEADERS[0]%%:*}" -e "ZAP_AUTH_HEADER_VALUE=$(printf '%s' "${HEADERS[0]#*:}" | sed 's/^ *//')")
  fi
  zap_opts=(-t "$zap_target" -J zap.json -r zap.html -I)
  [ "$AJAX" = 1 ] && zap_opts+=(-j)
  run zap "$OUT/zap.json" docker run --rm --add-host=host.docker.internal:host-gateway \
    -v "$OUT:/zap/wrk:rw" ${env_args[@]+"${env_args[@]}"} \
    ghcr.io/zaproxy/zaproxy:stable "$script" "${zap_opts[@]}"
else skip zap "docker is not running"; fi

# --- Nuclei --------------------------------------------------------------
if have nuclei; then
  exclude=dos,fuzz,intrusive,bruteforce,osint
  [ "$MODE" = active ] && exclude=dos
  read_args -H
  run nuclei "$OUT/nuclei.jsonl" nuclei -u "$TARGET" -silent -no-color -etags "$exclude" \
    -severity low,medium,high,critical -rate-limit 50 ${ARGS[@]+"${ARGS[@]}"} -jsonl -o "$OUT/nuclei.jsonl"
else skip nuclei "not installed"; fi

# --- ffuf (active only) --------------------------------------------------
if [ "$MODE" = active ]; then
  wl="$CACHE_DIR/wordlists/raft-medium-directories.txt"
  if ! have ffuf; then skip ffuf "not installed"
  elif [ ! -s "$wl" ]; then skip ffuf "wordlist missing: run install-tools.sh dast"
  else
    read_args -H
    # -ac drops the catch-all response a SPA returns for every path.
    run ffuf "$OUT/ffuf.json" ffuf -u "$TARGET/FUZZ" -w "$wl" -ac -rate 50 -t 20 -s \
      -mc 200,204,301,302,307,401,403,405,500 ${ARGS[@]+"${ARGS[@]}"} -of json -o "$OUT/ffuf.json"
  fi
fi

print_summary
echo
echo "Next: python3 -I $SKILL_DIR/scripts/summarize.py $OUT"
