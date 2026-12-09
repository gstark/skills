#!/usr/bin/env bash
# Install the scanners the rails-security-audit skill uses.
#
#   install-tools.sh                 # every group
#   install-tools.sh code            # code + dependency + secret scanners
#   install-tools.sh dast infra      # only these groups
#   install-tools.sh --check         # report what is present, install nothing
#
# Groups:
#   code   semgrep, codeql, brakeman, bundler-audit, ruby_audit, rubocop +
#          rubocop-rails, osv-scanner, trivy, gitleaks, trufflehog
#   dast   ZAP (docker image), nuclei + templates, ffuf + wordlists, sqlmap
#   infra  nmap, testssl.sh, sslyze, lynis (local copy to push to hosts),
#          checkov, prowler, scoutsuite, MDN HTTP Observatory CLI
#
# Order of methods per tool: Homebrew (macOS or Linux), then pipx, go
# install, apt, or a direct download into ~/.cache/rails-security-audit/bin.
# A tool that cannot be installed is reported and the script continues.
# Exit code is 1 if any requested tool is still missing at the end.
set -uo pipefail
source "$(dirname "$0")/lib.sh"

CHECK_ONLY=0
GROUPS_WANTED=()
for a in "$@"; do
  case "$a" in
    --check) CHECK_ONLY=1 ;;
    code|dast|infra) GROUPS_WANTED+=("$a") ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) die "unknown argument: $a" ;;
  esac
done
[ ${#GROUPS_WANTED[@]} -gt 0 ] || GROUPS_WANTED=(code dast infra)

/bin/mkdir -p "$CACHE_DIR/bin" "$CACHE_DIR/wordlists"
OS=$(uname -s)
ARCH=$(uname -m)
MISSING=()

brew_formula() { have brew && brew install --quiet "$@"; }
brew_cask() { [ "$OS" = Darwin ] && have brew && brew install --quiet --cask "$@"; }
pipx_pkg() {
  if ! have pipx; then
    have brew && brew install --quiet pipx
    have pipx || { have python3 && python3 -m pip install --user pipx; }
  fi
  have pipx && pipx install --force "$@"
}
go_pkg() { have go && go install "$@"; }
apt_pkg() { have apt-get && sudo -n true 2>/dev/null && sudo apt-get install -y -qq "$@"; }

# ensure BINARY METHOD... — try each "kind:arg" method until BINARY exists.
ensure() {
  local bin="$1"; shift
  # A binary that is on PATH but cannot start (a stale shim) counts as missing.
  if have "$bin" && "$bin" --help >/dev/null 2>&1; then printf '  %-24s %s\n' "$bin" "${GREEN}ok${RESET} ($(command -v "$bin"))"; return 0; fi
  have "$bin" && warn "$bin at $(command -v "$bin") does not start; installing a working copy"
  if [ "$CHECK_ONLY" = 1 ]; then printf '  %-24s %s\n' "$bin" "${RED}missing${RESET}"; MISSING+=("$bin"); return 1; fi
  local m
  for m in "$@"; do
    banner "install $bin via $m"
    case "$m" in
      brew:*) brew_formula "${m#brew:}" ;;
      cask:*) brew_cask "${m#cask:}" ;;
      pipx:*) pipx_pkg "${m#pipx:}" ;;
      go:*) go_pkg "${m#go:}" ;;
      apt:*) apt_pkg "${m#apt:}" ;;
      gem:*) gem install --no-document "${m#gem:}" ;;
      fn:*) "${m#fn:}" ;;
    esac
    hash -r
    have "$bin" && "$bin" --help >/dev/null 2>&1 && { printf '  %-24s %s\n' "$bin" "${GREEN}installed${RESET}"; return 0; }
  done
  printf '  %-24s %s\n' "$bin" "${RED}NOT INSTALLED${RESET}"
  MISSING+=("$bin")
  return 1
}

# --- direct-download fallbacks -------------------------------------------

gh_latest_asset() { # REPO REGEX -> download URL of the newest matching asset
  curl -fsSL "https://api.github.com/repos/$1/releases/latest" \
    | grep -Eo '"browser_download_url": *"[^"]+"' | cut -d'"' -f4 | grep -E "$2" | head -1
}

dl_trivy() { curl -fsSL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sh -s -- -b "$CACHE_DIR/bin"; }
dl_trufflehog() { curl -fsSL https://raw.githubusercontent.com/trufflesecurity/trufflehog/main/scripts/install.sh | sh -s -- -b "$CACHE_DIR/bin"; }
dl_gitleaks() {
  local os arch url
  os=$(echo "$OS" | tr '[:upper:]' '[:lower:]'); [ "$os" = darwin ] || os=linux
  case "$ARCH" in arm64|aarch64) arch=arm64 ;; *) arch=x64 ;; esac
  url=$(gh_latest_asset gitleaks/gitleaks "_${os}_${arch}\.tar\.gz$") || return 1
  curl -fsSL "$url" | tar -xz -C "$CACHE_DIR/bin" gitleaks
}
dl_testssl() {
  [ -d "$CACHE_DIR/testssl.sh" ] || git clone --depth 1 https://github.com/testssl/testssl.sh "$CACHE_DIR/testssl.sh"
  /bin/ln -sf "$CACHE_DIR/testssl.sh/testssl.sh" "$CACHE_DIR/bin/testssl.sh"
}
dl_codeql() {
  local plat url
  case "$OS" in Darwin) plat=osx64 ;; *) plat=linux64 ;; esac
  url=$(gh_latest_asset github/codeql-action "codeql-bundle-${plat}\.tar\.gz$") || return 1
  curl -fsSL "$url" | tar -xz -C "$CACHE_DIR" && /bin/ln -sf "$CACHE_DIR/codeql/codeql" "$CACHE_DIR/bin/codeql"
}
dl_sqlmap() {
  [ -d "$CACHE_DIR/sqlmap" ] || git clone --depth 1 https://github.com/sqlmapproject/sqlmap "$CACHE_DIR/sqlmap"
  printf '#!/bin/sh\nexec python3 "%s/sqlmap/sqlmap.py" "$@"\n' "$CACHE_DIR" >"$CACHE_DIR/bin/sqlmap"
  chmod +x "$CACHE_DIR/bin/sqlmap"
}

# --- groups --------------------------------------------------------------

install_code() {
  banner "group: code"
  ensure semgrep brew:semgrep pipx:semgrep
  ensure codeql cask:codeql fn:dl_codeql
  ensure brakeman gem:brakeman
  ensure bundle-audit gem:bundler-audit
  ensure ruby-audit gem:ruby_audit
  ensure rubocop gem:rubocop
  if [ "$CHECK_ONLY" = 0 ] && ! gem list -i rubocop-rails >/dev/null 2>&1; then gem install --no-document rubocop-rails; fi
  gem list -i rubocop-rails >/dev/null 2>&1 || MISSING+=(rubocop-rails)
  ensure osv-scanner brew:osv-scanner go:github.com/google/osv-scanner/v2/cmd/osv-scanner@latest
  ensure trivy brew:trivy fn:dl_trivy
  ensure gitleaks brew:gitleaks fn:dl_gitleaks
  ensure trufflehog brew:trufflehog fn:dl_trufflehog
}

install_dast() {
  banner "group: dast"
  if have docker && docker info >/dev/null 2>&1; then
    if [ "$CHECK_ONLY" = 1 ]; then
      if docker image inspect ghcr.io/zaproxy/zaproxy:stable >/dev/null 2>&1; then
        printf '  %-24s %s\n' "zap (docker)" "${GREEN}ok${RESET}"
      else
        printf '  %-24s %s\n' "zap (docker)" "${RED}missing${RESET}"
        MISSING+=(zap)
      fi
    else
      banner "pull ZAP docker image"
      docker pull ghcr.io/zaproxy/zaproxy:stable || MISSING+=(zap)
    fi
  else
    warn "docker is not running: ZAP packaged scans need the ZAP docker image"
    MISSING+=(zap)
  fi
  ensure nuclei brew:nuclei go:github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest \
    && [ "$CHECK_ONLY" = 0 ] && nuclei -update-templates -silent
  ensure ffuf brew:ffuf go:github.com/ffuf/ffuf/v2@latest
  local wl base=https://raw.githubusercontent.com/danielmiessler/SecLists/master/Discovery/Web-Content
  for wl in common.txt raft-medium-directories.txt raft-medium-files.txt; do
    [ -s "$CACHE_DIR/wordlists/$wl" ] && continue
    [ "$CHECK_ONLY" = 1 ] && { MISSING+=("wordlist:$wl"); continue; }
    curl -fsSL "$base/$wl" -o "$CACHE_DIR/wordlists/$wl" || MISSING+=("wordlist:$wl")
  done
  ensure sqlmap brew:sqlmap apt:sqlmap fn:dl_sqlmap
}

install_infra() {
  banner "group: infra"
  ensure nmap brew:nmap apt:nmap
  ensure testssl.sh brew:testssl fn:dl_testssl
  ensure sslyze pipx:sslyze
  # Lynis runs on the target host. Keep a local checkout to copy there.
  if [ "$CHECK_ONLY" = 0 ] && [ ! -x "$CACHE_DIR/lynis/lynis" ]; then
    banner "fetch lynis checkout for remote hosts"
    git clone --depth 1 https://github.com/CISOfy/lynis "$CACHE_DIR/lynis" || MISSING+=(lynis)
  fi
  [ -x "$CACHE_DIR/lynis/lynis" ] && printf '  %-24s %s\n' "lynis (for hosts)" "${GREEN}ok${RESET} ($CACHE_DIR/lynis)" || MISSING+=(lynis)
  ensure checkov brew:checkov pipx:checkov
  ensure prowler brew:prowler pipx:prowler
  ensure scout pipx:scoutsuite
  ensure mdn-http-observatory-scan "fn:npm_observatory"
}
npm_observatory() { have npm && npm install -g --silent @mdn/mdn-http-observatory; }

for g in "${GROUPS_WANTED[@]}"; do "install_$g"; done

banner "Result"
if [ ${#MISSING[@]} -eq 0 ]; then
  echo "${GREEN}All requested tools are present.${RESET}"
else
  echo "${RED}Missing:${RESET} ${MISSING[*]}"
  echo "The scan scripts skip a missing tool and record the skip in summary.tsv."
  exit 1
fi
