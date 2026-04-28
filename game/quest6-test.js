const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Capture browser console logs
  page.on('console', msg => {
    console.log(`[Browser] ${msg.type()}: ${msg.text()}`);
  });

  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('quest_6/submit')) {
      try {
        const body = await response.json();
        console.log(`[Network] SUBMIT ${url} => ${JSON.stringify(body)}`);
      } catch (e) {
        console.log(`[Network] SUBMIT ${url} => status=${response.status}`);
      }
    }
    if (url.includes('grade') || url.includes('quest_6/submit')) {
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
      await loginInput.fill('testuser13');
      const pwdInput = await page.$('input[type="password"]');
      if (pwdInput) await pwdInput.fill('test123456');
      const btn = await page.$('button');
      if (btn) await btn.click();
      await page.waitForTimeout(2000);
    }

    // Complete quests 1-5 via API
    await page.evaluate(async () => {
      // quest_1 (story)
      await fetch('/api/quest/quest_1/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_1/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['了解了期货市场'], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_2 (quiz)
      await fetch('/api/quest/quest_2/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_2/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['关键概念1', '关键概念2'], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_3 (story)
      await fetch('/api/quest/quest_3/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_3/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: [''], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_4 (analysis)
      await fetch('/api/quest/quest_4/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_4/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ answers: ['分析写得不错'], score: 100, grade: 'pass', evaluation: [] })
      });
      // quest_5 (trading with stop-loss)
      await fetch('/api/quest/quest_5/start', { method: 'POST', credentials: 'include' });
      await fetch('/api/quest/quest_5/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({
          questId: 'quest_5', questType: 'trading',
          position: { direction: 'buy', price: 3800, quantity: 2, stopLoss: 3780 }
        })
      });
    });
    await page.waitForTimeout(1000);

    // Check quest_6 unlocked
    const q6Check = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q6 = data.data?.apprentice?.find(q => q.id === 'quest_6');
      return { status: q6?.status, name: q6?.name, type: q6?.type };
    });
    console.log('[Test] Quest_6 check:', JSON.stringify(q6Check));

    if (q6Check.status !== 'unlocked') {
      console.log('[Test] Quest_6 not unlocked, cannot proceed');
      return;
    }

    // Start quest_6
    const startResult = await page.evaluate(async () => {
      const r = await fetch('/api/quest/quest_6/start', { method: 'POST', credentials: 'include' }).then(r => r.json());
      return r;
    });
    console.log('[Test] Quest_6 start:', JSON.stringify(startResult));
    const quest = startResult.data?.quest;

    if (!quest) {
      console.log('[Test] No quest data returned');
      return;
    }

    // Show TaskPanel
    await page.evaluate(async (q) => {
      await window.TaskPanel.show(q);
    }, quest);
    await page.waitForTimeout(500);

    // Check panel rendered
    const panelCheck = await page.evaluate(() => {
      const overlay = document.querySelector('.task-panel-overlay');
      return {
        exists: !!overlay,
        isInterview: overlay?.textContent?.includes('问题') || false,
        hasInput: !!document.querySelector('.interview-answer-input'),
        hasSubmit: !!document.querySelector('.submit-interview-btn')
      };
    });
    console.log('[Test] Panel check:', JSON.stringify(panelCheck));

    // Answer all 5 interview questions
    const interviewResult = await page.evaluate(async () => {
      const answers = [
        '期货是远期交割的标准化合约，有保证金和杠杆，可以双向交易。现货是即时买卖。',
        '螺纹钢在上海期货交易所交易，一手10吨。',
        '做多是买入看涨，比如3800买入涨到3900赚100点。做空是卖出看跌，3800卖出跌到3700赚100点。',
        '止损是控制亏损的手段，不设止损可能越亏越多导致爆仓。设了止损能在亏损可控时自动平仓。',
        '套期保值是企业用期货锁定成本或售价规避风险。比如钢厂怕跌价就在期货上卖出保值，钢厂、油厂都在做。'
      ];

      const results = [];
      for (let i = 0; i < answers.length; i++) {
        const input = document.querySelector('.interview-answer-input');
        const btn = document.querySelector('.submit-interview-btn');
        const progress = document.querySelector('.interview-progress')?.textContent;

        if (!input || !btn) {
          results.push({ question: i + 1, error: 'UI not found' });
          continue;
        }

        input.value = answers[i];
        input.dispatchEvent(new Event('input', { bubbles: true }));
        btn.click();

        // Wait for grading of each question
        await new Promise(r => setTimeout(r, 4000));

        // Extra wait after last question for completeTask
        if (i === answers.length - 1) {
          await new Promise(r => setTimeout(r, 3000));
        }

        results.push({ question: i + 1, progress, answered: true });
      }
      return results;
    });
    console.log('[Test] Interview answers:', JSON.stringify(interviewResult));

    // Check final status (already waited extra after last answer)
    const final = await page.evaluate(async () => {
      const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q6 = data.data?.apprentice?.find(q => q.id === 'quest_6');
      return {
        q6Status: q6?.status,
        q6Score: q6?.score,
        q6Grade: q6?.grade,
        isGraduation: q6?.isGraduation,
        promotion: q6?.promotion
      };
    });
    console.log('[Test] Final:', JSON.stringify(final));

    if (final.q6Status === 'completed') {
      console.log('\n=== Quest_6 E2E test PASSED ===');
      console.log('Score:', final.q6Score || 'N/A');
      console.log('Graduation: promoted to', final.promotion || 'trader');
    } else {
      console.log('\n=== Quest_6 E2E test FAILED (status:', final.q6Status, ') ===');
    }

  } catch (error) {
    console.error('[Test] Error:', error.message);
  } finally {
    await browser.close();
  }
})();
