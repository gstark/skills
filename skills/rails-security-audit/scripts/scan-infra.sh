#!/usr/bin/env bash
# Passive and read-only checks of the servers and accounts behind an app.
#
#   scan-infra.sh [--host HOST] [--port 443] [--full-ports]
#                 [--image IMAGE] [--platform linux/arm64]
#                 [--iac DIR] [--aws-profile PROFILE] [--scoutsuite] [--out DIR]
#
#   --host HOST         public host name: nmap, testssl.sh, sslyze, headers,
#                       MDN HTTP Observatory
#   --full-ports        nmap all 65535 TCP ports (default: top 1000)
#   --image IMAGE       trivy scan of a container image (Kamal/Docker deploys)
#   --platform P        image platform, for single-arch images (linux/arm64)
#   --iac DIR           checkov over infrastructure-as-code (Terraform/OpenTofu,
#                       Dockerfiles, CI workflows, Kubernetes)
#   --aws-profile P     prowler over the AWS account (read-only API calls; 15-60 min)
#   --scoutsuite        also run ScoutSuite with the same profile
#   --out DIR           report folder (default: ./tmp/security-audit/<timestamp>/infra)
#
# Run nmap from OUTSIDE the network (a laptop, not a host in the VPC), so
# the result shows what the internet sees.
# Lynis runs on the host itself: see lynis-remote.sh.
set -uo pipefail
source "$(dirname "$0")/lib.sh"

HOST=""; PORT=443; FULL=0; IMAGE=""; PLATFORM=""; IAC=""; PROFILE=""; SCOUT=0; OUT_ARG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --host) HOST="$2"; shift ;;
    --port) PORT="$2"; shift ;;
    --full-ports) FULL=1 ;;
    --image) IMAGE="$2"; shift ;;
    --platform) PLATFORM="$2"; shift ;;
    --iac) IAC="$2"; shift ;;
    --aws-profile) PROFILE="$2"; shift ;;
    --scoutsuite) SCOUT=1 ;;
    --out) OUT_ARG="$2"; shift ;;
    -h|--help) sed -n '2,22p' "$0"; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done
[ -n "$HOST$IMAGE$IAC$PROFILE" ] || die "give at least one of --host, --image, --iac, --aws-profile"

init_out "${OUT_ARG:-./tmp/security-audit/$(date +%Y%m%d-%H%M%S)/infra}"
echo "Reports: $OUT"

if [ -n "$HOST" ]; then
  if have nmap; then
    ports=(--top-ports 1000); [ "$FULL" = 1 ] && ports=(-p-)
    run nmap "$OUT/nmap.txt" nmap -Pn -sV -T4 "${ports[@]}" -oN "$OUT/nmap.txt" -oX "$OUT/nmap.xml" "$HOST"
  else skip nmap "not installed"; fi

  if have testssl.sh; then
    run testssl "$OUT/testssl.json" testssl.sh --quiet --color 0 --warnings batch --jsonfile "$OUT/testssl.json" "$HOST:$PORT"
  else skip testssl "not installed"; fi

  if have sslyze; then
    run sslyze "$OUT/sslyze.json" sslyze --quiet "--json_out=$OUT/sslyze.json" "$HOST:$PORT"
  else skip sslyze "not installed"; fi

  run headers "$OUT/headers.txt" sh -c 'curl -sS -o /dev/null -D "$0" "$1"' "$OUT/headers.txt" "https://$HOST:$PORT/"

  if have mdn-http-observatory-scan; then
    run observatory "$OUT/observatory.json" sh -c 'mdn-http-observatory-scan "$1" >"$0"' "$OUT/observatory.json" "$HOST"
  else skip observatory "not installed (npm i -g @mdn/mdn-http-observatory)"; fi
fi

if [ -n "$IMAGE" ]; then
  if have trivy; then
    extra=()
    [ -n "$PLATFORM" ] && extra+=(--platform "$PLATFORM")
    for f in .trivyignore.yaml .trivyignore; do [ -f "$f" ] && extra+=(--ignorefile "$f") && break; done
    run trivy-image "$OUT/trivy-image.json" trivy image --quiet --scanners vuln,secret,misconfig \
      ${extra[@]+"${extra[@]}"} --format json --output "$OUT/trivy-image.json" "$IMAGE"
  else skip trivy-image "not installed"; fi
fi

if [ -n "$IAC" ]; then
  if have checkov; then
    run checkov "$OUT/checkov.json" sh -c 'checkov -d "$1" --quiet --compact -o json --skip-path node_modules --skip-path .worktrees >"$0"' "$OUT/checkov.json" "$IAC"
  else skip checkov "not installed"; fi
fi

if [ -n "$PROFILE" ]; then
  if have prowler; then
    run prowler "" prowler aws --profile "$PROFILE" --status FAIL --output-formats json-ocsf html \
      --output-directory "$OUT/prowler" --output-filename prowler
  else skip prowler "not installed"; fi
  if [ "$SCOUT" = 1 ]; then
    if have scout; then
      run scoutsuite "" scout aws --profile "$PROFILE" --report-dir "$OUT/scoutsuite" --no-browser
    else skip scoutsuite "not installed"; fi
  fi
fi

print_summary
echo
echo "Next: python3 -I $SKILL_DIR/scripts/summarize.py $OUT"
