#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="${CI_RUN_ALPHA_DB:-/tmp/quant-ci-run-alpha.db}"
LOG_FILE="${ROOT_DIR}/test-results/ci-run-alpha-server.log"
PORT="${PORT:-3003}"

mkdir -p "${ROOT_DIR}/test-results"

export DATABASE_URL="file:${DB_FILE}"
export DISABLE_MARKET_FEED="true"
export MARKET_FEED_INTERVAL="10000"
export PORT="${PORT}"

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm"
touch "${DB_FILE}"

echo "[CI Run Alpha] Apply migrations"
npx prisma migrate deploy

echo "[CI Run Alpha] Generate prisma client"
npx prisma generate

echo "[CI Run Alpha] Seed test kline"
node scripts/seed-kline-for-tests.js

echo "[CI Run Alpha] Start server"
node server/index.js >"${LOG_FILE}" 2>&1 &
SERVER_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" 2>/dev/null; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "[CI Run Alpha] Wait for health endpoint"
for i in {1..40}; do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 1
  if [[ "$i" == "40" ]]; then
    echo "[CI Run Alpha] FAIL: server not healthy"
    tail -n 200 "${LOG_FILE}" || true
    exit 1
  fi
done

export E2E_BASE_URL="http://127.0.0.1:${PORT}"

echo "[CI Run Alpha] Run alpha gate"
npm run test:run-contract-live-constraints
npm run test:run-contract-flow
npm run test:run-card-effects
npm run test:run-score-breakdown
npm run test:run-postmortem
npm run test:run-daily-goals
npm run test:run-weekly-goals
npm run test:run-profile
npm run test:run-stats
npm run test:run-beta-progression
npm run test:run-history
npm run test:run-replay
npm run test:run-anti-cheat

echo "[CI Run Alpha] PASS"
