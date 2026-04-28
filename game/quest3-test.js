const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Go to game page
    await page.goto('http://localhost:51958/game.html', { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(3000);

    // 2. Handle login
    const loginInput = await page.$('input[placeholder="输入用户名"]');
    if (loginInput) {
      await loginInput.fill('testuser8');
      const pwdInput = await page.$('input[type="password"]');
      if (pwdInput) await pwdInput.fill('test123456');
      const btn = await page.$('button');
      if (btn) await btn.click();
      await page.waitForTimeout(2000);
    }

    console.log('[Test] Logged in');

    // 3. Complete quest_1 and quest_2 via API
    await page.evaluate(async () => {
      await fetch('/api/quest/quest_1/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_1/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['了解了期货市场'], score: 100, grade: 'pass', evaluation: [] })
      });
      await fetch('/api/quest/quest_2/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_2/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['关键概念1', '关键概念2'], score: 100, grade: 'pass', evaluation: [] })
      });
    });
    console.log('[Test] Pre-quests completed');

    // 4. Start quest_3
    const startResult = await page.evaluate(async () => {
      const r = await fetch('/api/quest/quest_3/start', { method: 'POST', credentials: 'include' }).then(r => r.json());
      return r;
    });
    console.log('[Test] Quest_3 started:', startResult.success);
    const quest = startResult.data?.quest;

    // 5. Show TaskPanel
    await page.evaluate(async (q) => {
      await window.TaskPanel.show(q);
    }, quest);
    await page.waitForTimeout(500);

    // Verify panel rendered
    const panelCheck = await page.evaluate(() => {
      const overlay = document.querySelector('.task-panel-overlay');
      return {
        exists: !!overlay,
        hasBuyBtn: !!document.querySelector('#buyBtn'),
        hasSellBtn: !!document.querySelector('#sellBtn'),
        hasQuantity: !!document.querySelector('#quantityInput'),
        variety: overlay?.textContent?.includes('螺纹钢'),
        price: overlay?.textContent?.includes('3800')
      };
    });
    console.log('[Test] Panel check:', JSON.stringify(panelCheck));

    // 6. Simulate trading: click buy (quantity defaults to 1)
    const tradeResult = await page.evaluate(async () => {
      const buyBtn = document.querySelector('#buyBtn');
      if (!buyBtn) return { error: 'No buy button' };

      console.log('[Page] Clicking buy...');
      buyBtn.click();

      // checkTradingCompletion has 1s delay before completeTask
      await new Promise(r => setTimeout(r, 2000));

      const overlay = document.querySelector('.task-panel-overlay');
      const posVisible = document.querySelector('#positionInfo')?.style?.display !== 'none';

      return {
        bought: true,
        positionVisible: posVisible,
        overlayExists: !!overlay
      };
    });
    console.log('[Test] Trade result:', JSON.stringify(tradeResult));

    // 7. Wait for submit API to complete
    await page.waitForTimeout(2000);

    // 8. Check final status
    const final = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q3 = data.data?.apprentice?.find(q => q.id === 'quest_3');
      const q4 = data.data?.apprentice?.find(q => q.id === 'quest_4');
      return {
        q3Status: q3?.status,
        q3Score: q3?.score,
        q3Grade: q3?.grade,
        q4Status: q4?.status
      };
    });
    console.log('[Test] Final:', JSON.stringify(final));

    if (final.q3Status === 'completed' && final.q4Status === 'unlocked') {
      console.log('\n=== Quest_3 E2E test PASSED ===');
      console.log('Quest_3 completed with score:', final.q3Score, 'grade:', final.q3Grade);
      console.log('Quest_4 is now:', final.q4Status);
    } else if (final.q3Status === 'completed') {
      console.log('\n=== Quest_3 completed, but quest_4 not unlocked ===');
    } else {
      console.log('\n=== Quest_3 E2E test FAILED (status:', final.q3Status, ') ===');
    }

  } catch (error) {
    console.error('[Test] Error:', error.message);
  } finally {
    await browser.close();
  }
})();
