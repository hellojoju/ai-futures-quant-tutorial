const { chromium } = require('playwright');
const { initGuestSession } = require('./helpers/concurrency-e2e-helpers');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const [userA, userB] = await Promise.all([initGuestSession(pageA), initGuestSession(pageB)]);
    if (!userA || !userB) {
      throw new Error(`会话初始化结果异常: userA=${userA}, userB=${userB}`);
    }
    if (userA === userB) {
      throw new Error(`会话未隔离：两个上下文命中同一 userId=${userA}`);
    }

    console.log('[Concurrency Session Isolation E2E] PASS');
    console.log(JSON.stringify({ userA, userB }, null, 2));
  } catch (error) {
    console.error('[Concurrency Session Isolation E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
