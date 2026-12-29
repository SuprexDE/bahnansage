#!/usr/bin/env bash
set -euo pipefail

address="${LISTEN:-127.0.0.1:8090}"

finish() {
  local result=$?
  if [ "$result" -ne 0 ]; then
    docker compose logs || true
  fi
  docker compose down --timeout 5 || true
  exit "$result"
}
trap finish EXIT

fetch() {
  curl --fail --silent --show-error --max-time 5 \
    --retry 10 --retry-delay 1 --retry-all-errors "http://$address$1"
}

docker compose up --detach --no-build --pull never
page="$(fetch /)"
script="$(grep --only-matching --max-count=1 '/assets/[^"]*\.js' <<<"$page")"
fetch "$script" >/dev/null
fetch /robots.txt >/dev/null
fetch /api/health | grep --quiet '"ok":true'
fetch /api/recordings | grep --quiet '"own":'
echo "Website, scripts and live trains answer."
