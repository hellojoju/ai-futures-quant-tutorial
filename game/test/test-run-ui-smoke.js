const { chromium } = require('playwright');

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3001';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      try {
        window.__E2E__ = true;
        window.localStorage.setItem('quant_onboarding_v1_done', '1');
        window.localStorage.setItem('quant_e2e_skip_onboarding', '1');
      } catch (_e) {}
    });
    await page.goto(`${BASE_URL}/game.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    for (let i = 0; i < 3; i += 1) {
      const dialog = await page.$('.dialog-overlay');
      if (!dialog) break;
      const btn = await page.$('.dialog-overlay .dialog-btn.primary');
      if (btn) {
        await btn.click();
        await page.waitForTimeout(800);
      } else {
        break;
      }
    }

    for (let i = 0; i < 2; i += 1) {
      const reward = await page.$('.reward-overlay');
      if (!reward) break;
      const btn = await page.$('.reward-overlay .dialog-btn.primary');
      if (btn) {
        await btn.click();
        await page.waitForTimeout(800);
      } else {
        break;
      }
    }

    const btn = await page.waitForSelector('#run-btn', { timeout: 15000 });
    await btn.click();

    await page.waitForSelector('.run-panel-overlay.active', { timeout: 15000 });
    await page.waitForSelector('#run-start-btn', { timeout: 15000 });
    await page.click('#run-start-btn');

    await page.waitForSelector('.run-contract-name', { timeout: 15000 });
    await page.waitForSelector('#run-finish-auto:not([disabled])', { timeout: 15000 });
    await page.waitForSelector('#run-style-advice', { timeout: 15000 });

    const phase3 = await page.$('text=Phase 3');
    if (phase3) throw new Error('Run panel still contains legacy Phase 3 label');
    const legacyInput = await page.$('#run-input-dd');
    if (legacyInput) throw new Error('Run panel still contains legacy settlement inputs');
    const settleBtnText = await page.$eval('#run-finish-auto', (el) => (el.textContent || '').trim());
    if (!settleBtnText.includes('结算')) throw new Error(`Unexpected settlement button label: ${settleBtnText}`);

    await page.click('#run-finish-auto');

    await page.waitForSelector('.run-choice-item [data-card-pick="1"]', { timeout: 15000 });
    await page.waitForSelector('#run-style-confirm', { timeout: 15000 });
    await page.waitForSelector('#run-style-hud', { timeout: 15000 });
    await page.click('.run-choice-item [data-card-pick="1"]');

    await page.waitForTimeout(1200);
    await page.waitForSelector('.run-contract-name', { timeout: 15000 });

    await page.click('#run-panel-close');
    await page.waitForTimeout(800);

    console.log('[Run UI Smoke] PASS');
  } catch (error) {
    console.error('[Run UI Smoke] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
