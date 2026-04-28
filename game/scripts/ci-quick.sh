#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="${CI_QUICK_DB:-/tmp/quant-ci-quick.db}"
LOG_FILE="${ROOT_DIR}/test-results/ci-quick-server.log"
PORT="${PORT:-3001}"

mkdir -p "${ROOT_DIR}/test-results"

export DATABASE_URL="file:${DB_FILE}"
export DISABLE_MARKET_FEED="true"
export MARKET_FEED_INTERVAL="10000"

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm"
touch "${DB_FILE}"

echo "[CI Quick] Apply migrations"
npx prisma migrate deploy

echo "[CI Quick] Generate prisma client"
npx prisma generate

echo "[CI Quick] Check migration status"
npx prisma migrate status

echo "[CI Quick] Seed test kline"
node scripts/seed-kline-for-tests.js

echo "[CI Quick] Start server"
node server/index.js >"${LOG_FILE}" 2>&1 &
SERVER_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" 2>/dev/null; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "[CI Quick] Wait for health endpoint"
for i in {1..40}; do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 1
  if [[ "$i" == "40" ]]; then
    echo "[CI Quick] FAIL: server not healthy"
    tail -n 200 "${LOG_FILE}" || true
    exit 1
  fi
done

echo "[CI Quick] Run concurrency gate"
npm run test:concurrency

echo "[CI Quick] PASS"
