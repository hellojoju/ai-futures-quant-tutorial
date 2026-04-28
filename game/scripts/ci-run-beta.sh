#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_FILE="${CI_RUN_BETA_DB:-/tmp/quant-ci-run-beta.db}"
LOG_FILE="${ROOT_DIR}/test-results/ci-run-beta-server.log"
PORT="${PORT:-3004}"

mkdir -p "${ROOT_DIR}/test-results"

export DATABASE_URL="file:${DB_FILE}"
export DISABLE_MARKET_FEED="true"
export MARKET_FEED_INTERVAL="10000"
export PORT="${PORT}"

rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm"
touch "${DB_FILE}"

echo "[CI Run Beta] Apply migrations"
npx prisma migrate deploy

echo "[CI Run Beta] Generate prisma client"
npx prisma generate

echo "[CI Run Beta] Seed test kline"
node scripts/seed-kline-for-tests.js

echo "[CI Run Beta] Start server"
node server/index.js >"${LOG_FILE}" 2>&1 &
SERVER_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" 2>/dev/null; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "[CI Run Beta] Wait for health endpoint"
for i in {1..40}; do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 1
  if [[ "$i" == "40" ]]; then
    echo "[CI Run Beta] FAIL: server not healthy"
    tail -n 200 "${LOG_FILE}" || true
    exit 1
  fi
done

export E2E_BASE_URL="http://127.0.0.1:${PORT}"

echo "[CI Run Beta] Run beta gate"
npm run test:run-contract-pool-isolation
npm run test:run-beta-structure
npm run test:run-beta-progression
npm run test:run-beta-style
npm run test:run-one-shot
npm run test:run-shock-volatility
npm run test:run-shock-breath
npm run test:run-summary-distribution
npm run test:run-summary-flags
npm run test:run-stats
npm run test:run-style-mastery
npm run test:run-exams
npm run test:run-exam-trend
npm run test:run-exam-recovery
npm run test:run-exam-risk
npm run test:run-trend-confirm-soft
npm run test:run-daily-goals
npm run test:run-weekly-goals
npm run test:run-profile
npm run test:run-ui-smoke
npm run test:stabilization

echo "[CI Run Beta] PASS"
