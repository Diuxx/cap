#!/usr/bin/env bash
set -uo pipefail

# Vérifie un site déployé, sans rien modifier.
# Usage : bash ops/check.sh [https://path.nicolabz.dev]
SITE="${1:-https://path.nicolabz.dev}"
IDENTITY="https://auth.nicolabz.dev"
PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
FAILURES=0

check() {
  if [ "$2" = "$3" ]; then
    echo "OK     $1"
  else
    echo "ÉCHEC  $1"
    echo "       attendu : $3"
    echo "       obtenu  : ${2:-rien}"
    FAILURES=$((FAILURES + 1))
  fi
}
status() { curl -s -m 15 -o /dev/null -w '%{http_code}' "$1"; }
header() {
  local url="$1" name="$2"
  shift 2
  curl -s -m 15 -o /dev/null -D - "$@" "$url" | tr -d '\r' |
    awk -v name="$name" 'tolower($0) ~ "^" name ":" { sub(/^[^:]*: */, ""); print }'
}

check "page d'accueil" "$(status "$SITE/")" 200
check "adresse interne" "$(status "$SITE/objectifs")" 200
check "fichier absent" "$(status "$SITE/absent.js")" 404
check "type du manifeste" "$(header "$SITE/manifest.webmanifest" content-type)" "application/manifest+json"
check "image d'aperçu du lien" "$(header "$SITE/brand/path-share.png" content-type)" "image/png"
check "service worker revérifié" "$(header "$SITE/sw.js" cache-control)" "no-cache"

expected="$(sed -n 's/^add_header Content-Security-Policy "\(.*\)" always;$/\1/p' "$PROJECT_DIR/ops/nginx/headers.conf")"
for path in / /objectifs /sw.js /absent.js; do
  check "CSP de $path" "$(header "$SITE$path" content-security-policy)" "$expected"
done
check "nosniff" "$(header "$SITE/" x-content-type-options)" "nosniff"

if [[ "$SITE" == https://* ]]; then
  check "HSTS" "$(header "$SITE/" strict-transport-security)" "max-age=31536000"
  check "HTTP redirigé" "$(header "http://${SITE#https://}/" location)" "$SITE/"
  check "Path déclarée dans Nicolabz Identity" \
    "$(header "$IDENTITY/api/session" access-control-allow-origin -H "Origin: $SITE")" "$SITE"
fi

[ "$FAILURES" = "0" ] || { echo "$FAILURES vérification(s) en échec." >&2; exit 1; }
