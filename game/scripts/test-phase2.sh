#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="${TEST_PHASE2_DB:-/tmp/quant-test-phase2.db}"
LOG_FILE="${ROOT_DIR}/test-results/test-phase2-server.log"
PORT="${TEST_PORT:-3012}"

mkdir -p "${ROOT_DIR}/test-results"

export DATABASE_URL="file:${DB_FILE}"
export DISABLE_MARKET_FEED="true"
export MARKET_FEED_INTERVAL="10000"
export TEST_PORT="${PORT}"
export PORT="${PORT}"

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm"
touch "${DB_FILE}"

echo "[Test Phase2] Apply migrations"
npx prisma migrate deploy

echo "[Test Phase2] Generate prisma client"
npx prisma generate

echo "[Test Phase2] Seed test kline"
node scripts/seed-kline-for-tests.js

echo "[Test Phase2] Start server"
node server/index.js >"${LOG_FILE}" 2>&1 &
SERVER_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" 2>/dev/null; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "[Test Phase2] Wait for health endpoint"
for i in {1..40}; do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 1
  if [[ "$i" == "40" ]]; then
    echo "[Test Phase2] FAIL: server not healthy"
    tail -n 200 "${LOG_FILE}" || true
    exit 1
  fi
done

echo "[Test Phase2] Run suite"
node test/test-kline-uniqueness.js
node test/test-news-ticker.js
node test/test-npc-dynamic.js

echo "[Test Phase2] PASS"
