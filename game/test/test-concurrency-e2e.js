const { execFileSync } = require('node:child_process');
const path = require('node:path');

const SUITES = [
  'test-concurrency-session-isolation-e2e.js',
  'test-concurrency-trading-idempotency-e2e.js',
  'test-concurrency-quest-submit-e2e.js',
  'test-concurrency-guest-upgrade-e2e.js',
  'test-concurrency-cancel-order-e2e.js'
];

let passed = 0;

for (const suite of SUITES) {
  const script = path.join(__dirname, suite);
  console.log(`[Concurrency Gate] RUN ${suite}`);
  try {
    execFileSync(process.execPath, [script], { stdio: 'inherit' });
    passed += 1;
  } catch (_error) {
    console.error(`[Concurrency Gate] FAIL at ${suite}`);
    process.exitCode = 1;
    break;
  }
}

if (passed === SUITES.length) {
  console.log('[Concurrency Gate] PASS');
  console.log(JSON.stringify({ total: SUITES.length, passed }, null, 2));
}
