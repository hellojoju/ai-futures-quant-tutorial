const { chromium } = require('playwright');
const {
  initGuestSession,
  concurrentTradingIdempotency
} = require('./helpers/concurrency-e2e-helpers');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const userId = await initGuestSession(page, { waitPriceCode: 'RB0' });
    const result = await concurrentTradingIdempotency(page);

    console.log('[Concurrency Trading Idempotency E2E] PASS');
    console.log(JSON.stringify({ userId, result }, null, 2));
  } catch (error) {
    console.error('[Concurrency Trading Idempotency E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
