#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="${TEST_PHASE3_DB:-/tmp/quant-test-phase3.db}"
LOG_FILE="${ROOT_DIR}/test-results/test-phase3-server.log"
PORT="${TEST_PORT:-3013}"

mkdir -p "${ROOT_DIR}/test-results"

export DATABASE_URL="file:${DB_FILE}"
export DISABLE_MARKET_FEED="true"
export MARKET_FEED_INTERVAL="10000"
export TEST_PORT="${PORT}"
export PORT="${PORT}"

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm"
touch "${DB_FILE}"

echo "[Test Phase3] Apply migrations"
npx prisma migrate deploy

echo "[Test Phase3] Generate prisma client"
npx prisma generate

echo "[Test Phase3] Seed test kline"
node scripts/seed-kline-for-tests.js

echo "[Test Phase3] Start server"
node server/index.js >"${LOG_FILE}" 2>&1 &
SERVER_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" 2>/dev/null; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "[Test Phase3] Wait for health endpoint"
for i in {1..40}; do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 1
  if [[ "$i" == "40" ]]; then
    echo "[Test Phase3] FAIL: server not healthy"
    tail -n 200 "${LOG_FILE}" || true
    exit 1
  fi
done

echo "[Test Phase3] Run suite"
node test/test-trading-models.js
node test/test-trading-api.js
node test/test-trading-terminal-ui.js
node test/test-liquidation.js
node test/test-trading-e2e.js

echo "[Test Phase3] PASS"
