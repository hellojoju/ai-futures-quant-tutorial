const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Login
    await page.goto('http://localhost:51958/game.html', { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(3000);

    const loginInput = await page.$('input[placeholder="输入用户名"]');
    if (loginInput) {
      await loginInput.fill('testuser9');
      const pwdInput = await page.$('input[type="password"]');
      if (pwdInput) await pwdInput.fill('test123456');
      const btn = await page.$('button');
      if (btn) await btn.click();
      await page.waitForTimeout(2000);
    }

    // 2. Complete quest_1, quest_2, quest_3
    await page.evaluate(async () => {
      // quest_1
      await fetch('/api/quest/quest_1/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_1/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['了解了期货市场'], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_2
      await fetch('/api/quest/quest_2/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_2/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['关键概念1', '关键概念2'], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_3
      await fetch('/api/quest/quest_3/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_3/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: [''], score: 100, grade: 'pass', evaluation: [] })
      });
    });
    await page.waitForTimeout(500);
    console.log('[Test] Pre-quests (1,2,3) completed');

    // 3. Verify quest_4 is unlocked
    const q4Check = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q4 = data.data?.apprentice?.find(q => q.id === 'quest_4');
      return { status: q4?.status, name: q4?.name };
    });
    console.log('[Test] Quest_4 check:', JSON.stringify(q4Check));

    if (q4Check.status !== 'unlocked') {
      console.log('[Test] Quest_4 not unlocked, cannot proceed');
      return;
    }

    // 4. Start quest_4
    const startResult = await page.evaluate(async () => {
      const r = await fetch('/api/quest/quest_4/start', { method: 'POST', credentials: 'include' }).then(r => r.json());
      return r;
    });
    console.log('[Test] Quest_4 start:', startResult.success);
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
        hasTextarea: !!document.querySelector('.analysis-textarea'),
        hasSubmit: !!document.querySelector('.submit-analysis-btn'),
        hasPrompt: overlay?.textContent?.includes('分析报告') || false
      };
    });
    console.log('[Test] Panel check:', JSON.stringify(panelCheck));

    // 6. Fill in analysis and submit
    const analysisResult = await page.evaluate(async (minWords) => {
      const textarea = document.querySelector('.analysis-textarea');
      const submitBtn = document.querySelector('.submit-analysis-btn');

      if (!textarea || !submitBtn) return { error: 'Analysis UI not found' };

      // Write a decent analysis report (must be >= minWords)
      const report = `螺纹钢期货近期价格从3750元/吨上涨至3850元/吨，涨幅约2.7%。上涨原因主要有几个方面：首先，基建投资增加带动钢材需求上升；其次，环保限产导致供应收缩；最后，市场情绪偏多，资金流入明显。从技术面来看，K线形态呈现多头排列，MACD金叉确认上涨趋势。短期内价格可能继续震荡上行，但需注意高位回调风险。建议设置止损位在3780元/吨附近，控制仓位不超过50%。`;

      textarea.value = report;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));

      const wordCount = document.querySelector('#wordCount')?.textContent;
      console.log('[Page] Word count:', wordCount);

      // Click submit
      submitBtn.click();

      // Wait for grading + submit (grading takes time due to AI evaluation)
      await new Promise(r => setTimeout(r, 5000));

      const overlay = document.querySelector('.task-panel-overlay');
      return {
        submitted: true,
        wordCount: wordCount,
        overlayExists: !!overlay
      };
    }, q4Check.minWords || 50);
    console.log('[Test] Analysis result:', JSON.stringify(analysisResult));

    // 7. Wait for API calls to complete
    await page.waitForTimeout(3000);

    // 8. Check final status
    const final = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q4 = data.data?.apprentice?.find(q => q.id === 'quest_4');
      const q5 = data.data?.apprentice?.find(q => q.id === 'quest_5');
      return {
        q4Status: q4?.status,
        q4Score: q4?.score,
        q4Grade: q4?.grade,
        q5Unlocked: q5?.status === 'unlocked'
      };
    });
    console.log('[Test] Final:', JSON.stringify(final));

    if (final.q4Status === 'completed' && final.q5Unlocked) {
      console.log('\n=== Quest_4 E2E test PASSED ===');
      console.log('Quest_4 completed with score:', final.q4Score, 'grade:', final.q4Grade);
      console.log('Quest_5 is now:', final.q5Unlocked ? 'unlocked' : 'locked');
    } else if (final.q4Status === 'completed') {
      console.log('\n=== Quest_4 completed, but quest_5 not unlocked ===');
    } else {
      console.log('\n=== Quest_4 E2E test FAILED (status:', final.q4Status, ') ===');
    }

  } catch (error) {
    console.error('[Test] Error:', error.message);
  } finally {
    await browser.close();
  }
})();
