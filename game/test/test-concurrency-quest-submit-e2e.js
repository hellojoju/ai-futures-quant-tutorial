const { chromium } = require('playwright');
const {
  initGuestSession,
  concurrentQuestSubmit
} = require('./helpers/concurrency-e2e-helpers');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const userId = await initGuestSession(page);
    const result = await concurrentQuestSubmit(page, 'quest_1');

    console.log('[Concurrency Quest Submit E2E] PASS');
    console.log(JSON.stringify({ userId, result }, null, 2));
  } catch (error) {
    console.error('[Concurrency Quest Submit E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
