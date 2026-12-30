#!/bin/sh
# Tests the whole system as one team: website, API, workers, schedulers, both MySQL databases, Redis and the Telegram bot,
# then breaks each part while it is working and checks that the fallbacks hold and every rupee is still right.
# It runs on a separate copy (http://localhost:8090) that is thrown away afterwards. Every outside service is a stand-in,
# so your own data, your bot and your backups are never touched.
# Usage: scripts/test-system.sh [all | bot | fallbacks | site]   KEEP=1 leaves the copy running.
set -e
cd "$(dirname "$0")/.."
export SYSTEM_DIR="${SYSTEM_DIR:-$(mktemp -d)}" COMPOSE_PROJECT_NAME=gkcopy COMPOSE_FILE=docker-compose.yml:scripts/system/compose.yml
export WEB_PORT=8090 MYSQL_PORT=3317 REDIS_PORT=6390
[ "$(docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["name"])')" = gkcopy ] || { echo "This would not run on the copy; stopping."; exit 1; }
mkdir -p "$SYSTEM_DIR/cert" "$SYSTEM_DIR/backups"
if [ ! -f "$SYSTEM_DIR/cert/ca.pem" ]; then (
  cd "$SYSTEM_DIR/cert"
  openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=GigKavach system test" -keyout ca.key -out ca.pem 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -subj "/CN=outside" -keyout key.pem -out cert.csr 2>/dev/null
  printf 'subjectAltName=DNS:api.telegram.org,DNS:api.tomorrow.io,DNS:api.open-meteo.com,DNS:air-quality-api.open-meteo.com,DNS:api.waqi.info,DNS:www.thehindu.com,DNS:sachet.ndma.gov.in,DNS:api.razorpay.com' > names
  openssl x509 -req -in cert.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 2 -extfile names -out cert.pem 2>/dev/null
); fi
[ -n "$KEEP" ] || trap 'docker compose down --volumes --remove-orphans >/dev/null 2>&1' EXIT
docker compose up -d --build --wait outside mysql mysql-standby redis web api-1 api-2 worker-1 worker-2 scheduler-1 scheduler-2 backup
docker compose up -d standby-setup
python3 scripts/system/run.py "$@"
