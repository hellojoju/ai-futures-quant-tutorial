const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  const logs = [];

  page.on('console', msg => logs.push(msg.text()));
  page.on('pageerror', err => logs.push(`ERROR: ${err.message}`));

  console.log('=== UI 刷新测试 ===\n');

  console.log('1. 打开游戏页面...');
  await page.goto('http://localhost:51958/game.html');
  await page.waitForTimeout(3000);

  // 处理欢迎对话框
  const welcomeDialog = await page.$('.dialog-overlay');
  if (welcomeDialog) {
    const startBtn = await page.$('.dialog-btn.primary');
    if (startBtn) {
      await startBtn.click();
      await page.waitForTimeout(1000);
    }
  }

  // 处理奖励弹窗
  const rewardOverlay = await page.$('.reward-overlay');
  if (rewardOverlay) {
    const continueBtn = await page.$('.reward-overlay .dialog-btn.primary');
    if (continueBtn) {
      await continueBtn.click();
      await page.waitForTimeout(1000);
    }
  }

  // 获取初始经验值和资金
  console.log('\n2. 获取初始状态...');
  const getStats = async () => {
    const header = await page.$('.game-header');
    if (!header) return null;

    const text = await header.evaluate(el => el.textContent);
    const expMatch = text.match(/经验值[^\d]*(\d+)/);
    const moneyMatch = text.match(/¥([\d,]+)/);

    return {
      experience: expMatch ? parseInt(expMatch[1]) : 0,
      money: moneyMatch ? parseInt(moneyMatch[1].replace(/,/g, '')) : 0
    };
  };

  const initialStats = await getStats();
  console.log('   初始状态:', initialStats);

  // 点击电脑打开任务看板
  console.log('\n3. 打开任务看板...');
  const computer = await page.$('#object-computer');
  if (computer) {
    await computer.click();
    await page.waitForTimeout(1000);

    // 点击第一个任务
    const firstQuest = await page.$('.quest-board-item');
    if (firstQuest) {
      await firstQuest.click();
      await page.waitForTimeout(1000);

      // 点击开始任务
      const startBtn = await page.$('.dialog-btn.primary');
      if (startBtn) {
        await startBtn.click();
        await page.waitForTimeout(2000);
      }

      // 完成任务流程（快速答题）
      console.log('\n4. 开始答题...');

      // 找到所有选项按钮并依次点击
      for (let i = 0; i < 5; i++) {
        const buttons = await page.$$('.quest-scene-panel button');
        if (buttons.length > 0) {
          const randomBtn = buttons[Math.floor(Math.random() * buttons.length)];
          await randomBtn.click();
          await page.waitForTimeout(1500);

          // 点击继续对话
          const dialogBtn = await page.$('.dialog-btn.primary');
          if (dialogBtn) {
            await dialogBtn.click();
            await page.waitForTimeout(1000);
          }
        }
      }

      // 检查是否完成任务并显示结果
      console.log('\n5. 检查任务结果...');
      const taskDialog = await page.$('.task-dialog-overlay');
      if (taskDialog) {
        const dialogText = await taskDialog.evaluate(el => el.textContent);
        console.log('   任务结果对话框:', dialogText.substring(0, 150));

        // 点击继续关闭对话框
        const continueBtn = await page.$('.task-dialog-btn');
        if (continueBtn) {
          await continueBtn.click();
          await page.waitForTimeout(2000);
        }
      }

      // 获取更新后的状态
      console.log('\n6. 获取更新后的状态...');
      const updatedStats = await getStats();
      console.log('   更新后状态:', updatedStats);

      // 验证状态是否更新
      if (updatedStats && initialStats) {
        const expChanged = updatedStats.experience !== initialStats.experience;
        const moneyChanged = updatedStats.money !== initialStats.money;

        console.log('\n=== 验证结果 ===');
        console.log(`   经验值变化: ${initialStats.experience} → ${updatedStats.experience} ${expChanged ? '✅' : '❌'}`);
        console.log(`   虚拟资金变化: ${initialStats.money} → ${updatedStats.money} ${moneyChanged ? '✅' : '❌'}`);

        if (expChanged || moneyChanged) {
          console.log('\n✅ UI 自动刷新功能正常！');
        } else {
          console.log('\n❌ UI 未自动刷新，需要检查订阅逻辑');
        }
      }
    }
  }

  // 检查错误
  const errors = logs.filter(l => l.startsWith('ERROR') || l.includes('未定义'));
  if (errors.length > 0) {
    console.log('\n错误日志:', errors);
  }

  // 保持浏览器打开以便查看
  console.log('\n测试完成，浏览器保持打开，按 Ctrl+C 退出...');
  // await browser.close();
})();