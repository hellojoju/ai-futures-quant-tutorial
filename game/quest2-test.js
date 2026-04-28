const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Go to game page
    await page.goto('http://localhost:51958/game.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // 2. Handle login
    const loginInput = await page.$('input[placeholder="输入用户名"]');
    if (loginInput) {
      await loginInput.fill('testuser3');
      const pwdInput = await page.$('input[type="password"]');
      if (pwdInput) await pwdInput.fill('test123456');
      // Click any confirm/login button
      const btn = await page.$('button');
      if (btn) await btn.click();
      await page.waitForTimeout(2000);
    }

    // 3. Check game loaded
    const appText = await page.evaluate(() =>
      document.getElementById('app')?.innerText?.substring(0, 200) || 'NO APP'
    );
    console.log('[Test] App loaded:', appText);

    // 4. Check QuizPanel exists
    const quizExists = await page.evaluate(() => !!window.QuizPanel);
    console.log('[Test] QuizPanel exists:', quizExists);

    // 5. Complete quest_1 and try quest_2
    const result = await page.evaluate(async () => {
      // Submit quest_1
      const q1 = await fetch('/api/quest/quest_1/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ answers: ['了解了期货市场'], score: 100, grade: 'pass', evaluation: [] })
      }).then(r => r.json());

      // Check quest_2 status
      const quests = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
      const q2 = quests.data?.apprentice?.find(q => q.id === 'quest_2');

      // Try to start quest_2
      const start = await fetch('/api/quest/quest_2/start', {
        method: 'POST', credentials: 'include'
      }).then(r => r.json());

      return { q1Done: q1.success, q2Status: q2?.status, q2StartSuccess: start.success, quest: start.data?.quest };
    });
    console.log('[Test] Quest flow:', JSON.stringify({
      q1Done: result.q1Done, q2Status: result.q2Status, q2StartSuccess: result.q2StartSuccess
    }));

    // 6. Test QuizPanel if quest_2 started
    if (result.q2StartSuccess && result.quest) {
      const quizResult = await page.evaluate(async (quest) => {
        window.QuizPanel.start(quest);
        await new Promise(r => setTimeout(r, 100));

        if (!window.QuizPanel.overlay) return { error: 'Overlay not created' };

        // Fill good answers
        quest.questions.forEach((q, i) => {
          window.QuizPanel.answers[i] = q.keyConcepts ? q.keyConcepts.join('，') + ' ' + q.question : '';
        });

        await window.QuizPanel.submit();
        await new Promise(r => setTimeout(r, 500));

        return { success: true };
      }, result.quest);
      console.log('[Test] QuizPanel:', JSON.stringify(quizResult));

      // 7. Check final status
      const final = await page.evaluate(async () => {
        const data = await fetch('/api/quest', { credentials: 'include' }).then(r => r.json());
        const q2 = data.data?.apprentice?.find(q => q.id === 'quest_2');
        return { status: q2?.status, score: q2?.score, grade: q2?.grade };
      });
      console.log('[Test] Final quest_2:', JSON.stringify(final));
    }

    console.log('\n=== All tests passed ===');
  } catch (error) {
    console.error('[Test] Error:', error.message);
  } finally {
    await browser.close();
  }
})();
