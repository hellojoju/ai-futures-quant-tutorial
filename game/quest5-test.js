const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('grade') || url.includes('quest_5/submit')) {
      try {
        const body = await response.json();
        console.log(`[Network] ${url} => success=${body.success}`);
      } catch (e) {
        console.log(`[Network] ${url} => status=${response.status}`);
      }
    }
  });

  try {
    await page.goto('http://localhost:51958/game.html', { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Login
    const loginInput = await page.$('input[placeholder="输入用户名"]');
    if (loginInput) {
      await loginInput.fill('testuser12');
      const pwdInput = await page.$('input[type="password"]');
      if (pwdInput) await pwdInput.fill('test123456');
      const btn = await page.$('button');
      if (btn) await btn.click();
      await page.waitForTimeout(2000);
    }

    // Complete quests 1-4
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
      await fetch('/api/quest/quest_3/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_3/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: [''], score: 100, grade: 'pass', evaluation: [] })
      });
      await fetch('/api/quest/quest_4/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_4/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['分析写得不错'], score: 100, grade: 'pass', evaluation: [] })
      });
    });
    await page.waitForTimeout(500);

    // Check quest_5 unlocked
    const q5Check = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q5 = data.data?.apprentice?.find(q => q.id === 'quest_5');
      return { status: q5?.status, name: q5?.name };
    });
    console.log('[Test] Quest_5 check:', JSON.stringify(q5Check));

    if (q5Check.status !== 'unlocked') {
      console.log('[Test] Quest_5 not unlocked, cannot proceed');
      return;
    }

    // Start quest_5
    const startResult = await page.evaluate(async () => {
      const r = await fetch('/api/quest/quest_5/start', { method: 'POST', credentials: 'include' }).then(r => r.json());
      return r;
    });
    console.log('[Test] Quest_5 start:', JSON.stringify(startResult));
    const quest = startResult.data?.quest;

    // Show TaskPanel
    await page.evaluate(async (q) => {
      await window.TaskPanel.show(q);
    }, quest);
    await page.waitForTimeout(500);

    // Check panel
    const panelCheck = await page.evaluate(() => {
      const overlay = document.querySelector('.task-panel-overlay');
      return {
        exists: !!overlay,
        hasBuyBtn: !!document.querySelector('#buyBtn'),
        hasSellBtn: !!document.querySelector('#sellBtn'),
        hasQuantity: !!document.querySelector('#quantityInput'),
        hasStopLoss: !!document.querySelector('#stopLossInput')
      };
    });
    console.log('[Test] Panel check:', JSON.stringify(panelCheck));

    if (!panelCheck.hasStopLoss) {
      console.log('[Test] WARNING: Stop-loss input not rendered');
    }

    // Simulate trading
    const tradeResult = await page.evaluate(async () => {
      const buyBtn = document.querySelector('#buyBtn');
      const stopLossInput = document.querySelector('#stopLossInput');
      if (!buyBtn) return { error: 'No buy button' };

      // Fill stop-loss if required
      if (stopLossInput) {
        stopLossInput.value = '3780';
        stopLossInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      buyBtn.click();
      // Wait for checkTradingCompletion delay
      await new Promise(r => setTimeout(r, 2000));
      return { stopLossSet: !!stopLossInput?.value };
    });
    console.log('[Test] Trade result:', JSON.stringify(tradeResult));

    // Wait for API
    await page.waitForTimeout(2000);

    // Check final status
    const final = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q5 = data.data?.apprentice?.find(q => q.id === 'quest_5');
      const q6 = data.data?.apprentice?.find(q => q.id === 'quest_6');
      return {
        q5Status: q5?.status,
        q5Score: q5?.score,
        q5Grade: q5?.grade,
        q6Unlocked: q6?.status === 'unlocked'
      };
    });
    console.log('[Test] Final:', JSON.stringify(final));

    if (final.q5Status === 'completed' && final.q6Unlocked) {
      console.log('\n=== Quest_5 E2E test PASSED ===');
    } else if (final.q5Status === 'completed') {
      console.log('\n=== Quest_5 completed, but quest_6 not unlocked ===');
    } else {
      console.log('\n=== Quest_5 E2E test FAILED (status:', final.q5Status, ') ===');
    }

  } catch (error) {
    console.error('[Test] Error:', error.message);
  } finally {
    await browser.close();
  }
})();
