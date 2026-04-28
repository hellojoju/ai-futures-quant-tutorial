const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];

  page.on('console', msg => logs.push(msg.text()));
  page.on('pageerror', err => logs.push(`ERROR: ${err.message}`));

  await page.goto('http://localhost:51958/game.html');
  await page.waitForTimeout(3000);

  // 处理欢迎对话框
  const welcomeDialog = await page.$('.dialog-overlay');
  if (welcomeDialog) {
    const startBtn = await page.$('.dialog-btn.primary');
    if (startBtn) await startBtn.click();
    await page.waitForTimeout(1000);
  }

  // 处理奖励弹窗
  const rewardOverlay = await page.$('.reward-overlay');
  if (rewardOverlay) {
    const continueBtn = await page.$('.reward-overlay .dialog-btn.primary');
    if (continueBtn) await continueBtn.click();
    await page.waitForTimeout(1000);
  }

  // 点击电脑打开任务看板
  const computer = await page.$('#object-computer');
  if (computer) {
    await computer.click();
    await page.waitForTimeout(2000);
  }

  // 点击第一个任务
  const questBoard = await page.$('.quest-board-overlay');
  if (questBoard) {
    const firstQuest = await page.$('.quest-board-item');
    if (firstQuest) {
      await firstQuest.click();
      await page.waitForTimeout(2000);

      // 关键调试：检查是否弹出了对话
      const dialogOverlay = await page.$('.dialog-overlay');
      if (dialogOverlay) {
        console.log('✅ 发现对话对话框！');
        const dialogText = await page.$eval('.dialog-overlay', el => el.textContent.substring(0, 200));
        console.log('对话内容:', dialogText);

        // 点击"开始任务"按钮
        const startBtn = await page.$('.dialog-btn.primary');
        if (startBtn) {
          console.log('点击"开始任务"...');
          await startBtn.click();
          await page.waitForTimeout(3000);
        } else {
          console.log('❌ 未找到"开始任务"按钮');
        }
      } else {
        console.log('❌ 未发现对话对话框，可能直接切换场景了');
      }

      // 检查当前场景
      const bg = await page.$eval('.scene-background', el => el.style.backgroundImage).catch(() => 'none');
      console.log('当前背景:', bg);

      // 检查是否有 exchange scene 的元素
      const exchangeObjects = await page.$$('.scene-object');
      console.log('场景物件数量:', exchangeObjects.length);
      for (const obj of exchangeObjects) {
        const name = await obj.getAttribute('id');
        console.log('  物件:', name);
      }

      // 检查是否有 quest-scene-panel
      const panel = await page.$('.quest-scene-panel');
      if (panel) {
        console.log('✅ 选择面板存在！');
      } else {
        console.log('❌ 选择面板不存在');
      }
    }
  }

  // 打印所有错误
  const errors = logs.filter(l => l.startsWith('ERROR'));
  if (errors.length > 0) {
    console.log('\n错误日志:');
    errors.forEach(e => console.log(' ', e));
  }

  // 打印关键日志
  const relevantLogs = logs.filter(l => l.includes('switchTo') || l.includes('onEnter') || l.includes('render') || l.includes('exchange') || l.includes('场景'));
  if (relevantLogs.length > 0) {
    console.log('\n相关日志:');
    relevantLogs.forEach(l => console.log(' ', l));
  }

  await browser.close();
})();
