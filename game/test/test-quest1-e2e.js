const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];

  page.on('console', msg => logs.push(msg.text()));
  page.on('pageerror', err => logs.push(`ERROR: ${err.message}`));

  console.log('1. 打开游戏页面...');
  await page.goto('http://localhost:51958/game.html');
  await page.waitForTimeout(3000);

  console.log('2. 检查初始化是否成功...');
  const hasError = logs.some(l => l.includes('初始化失败') || l.includes('ERROR'));
  console.log('   控制台日志:', logs.slice(0, 15).join('\n   '));

  // 检查是否有游戏容器
  const gameContainer = await page.$('.game-container');
  if (!gameContainer) {
    console.log('   ❌ 游戏容器不存在，初始化可能失败');
  } else {
    console.log('   ✅ 游戏容器存在');
  }

  // 处理欢迎对话框
  console.log('2.5. 检查欢迎对话框...');
  const welcomeDialog = await page.$('.dialog-overlay');
  if (welcomeDialog) {
    console.log('   发现欢迎对话框，点击"开始"...');
    const startBtn = await page.$('.dialog-btn.primary');
    if (startBtn) {
      await startBtn.click();
      await page.waitForTimeout(1000);
      console.log('   ✅ 已关闭欢迎对话框');
    }
  } else {
    console.log('   无需处理欢迎对话框');
  }

  // 处理奖励弹窗（新用户点击"开始"后会弹出）
  console.log('2.6. 检查奖励弹窗...');
  const rewardOverlay = await page.$('.reward-overlay');
  if (rewardOverlay) {
    console.log('   发现奖励弹窗，点击"继续"...');
    const continueBtn = await page.$('.reward-overlay .dialog-btn.primary');
    if (continueBtn) {
      await continueBtn.click();
      await page.waitForTimeout(1000);
      console.log('   ✅ 已关闭奖励弹窗');
    }
  } else {
    console.log('   无奖励弹窗');
  }

  // 检查是否有场景对象
  const sceneObjects = await page.$$('.scene-object');
  console.log(`   场景物件数量: ${sceneObjects.length}`);

  // 尝试点击电脑
  const computer = await page.$('#object-computer');
  if (computer) {
    console.log('3. 点击电脑...');
    await computer.click();
    await page.waitForTimeout(2000);

    // 检查是否弹出任务看板
    const questBoard = await page.$('.quest-board-overlay');
    if (questBoard) {
      console.log('   ✅ 任务看板已弹出');
      const quests = await page.$$('.quest-board-item');
      console.log(`   任务数量: ${quests.length}`);

      // 尝试点击第一个任务
      if (quests.length > 0) {
        const firstQuest = quests[0];
        const questName = await firstQuest.$eval('h4', el => el.textContent);
        console.log(`4. 点击第一个任务: ${questName}`);
        await firstQuest.click();
        await page.waitForTimeout(1000);

        // 处理任务开始对话框（老王开场对话）
        console.log('4.5. 检查任务开始对话框...');
        const startDialog = await page.$('.dialog-overlay');
        if (startDialog) {
          const dialogContent = await page.$eval('.dialog-overlay', el => el.textContent.substring(0, 100));
          console.log(`   对话内容: ${dialogContent}...`);
          const startBtn = await page.$('.dialog-btn.primary');
          if (startBtn) {
            console.log('   点击"开始任务"...');
            await startBtn.click();
            await page.waitForTimeout(3000);
          }
        }

        // 检查是否切换场景
        const currentScene = await page.$('.scene-container');
        if (currentScene) {
          const sceneName = await page.$eval('.scene-container', el => {
            const bg = el.querySelector('.scene-background');
            return bg ? bg.style.backgroundImage : 'none';
          });
          console.log(`   场景已切换: ${sceneName}`);

          // 检查是否有选择面板
          const choicePanel = await page.$('.quest-scene-panel');
          if (choicePanel) {
            console.log('   ✅ 选择面板已显示');
            const panelText = await page.$eval('.quest-scene-panel', el => el.textContent);
            console.log(`   面板内容: ${panelText.substring(0, 100)}...`);

            // 点击第一个选项
            const buttons = await page.$$('.quest-scene-panel button');
            if (buttons.length > 0) {
              const btnText = await buttons[0].evaluate(el => el.textContent);
              console.log(`5. 点击选项: ${btnText}`);
              await buttons[0].click();
              await page.waitForTimeout(2000);

              // 检查是否弹出对话
              const dialog = await page.$('.dialog-overlay');
              if (dialog) {
                console.log('   ✅ 对话已弹出');
                const dialogContent = await page.$eval('.dialog-content, .dialog-overlay', el => el.textContent);
                console.log(`   对话内容: ${dialogContent.substring(0, 100)}...`);
              } else {
                console.log('   ❌ 对话未弹出');
              }
            }
          } else {
            console.log('   ❌ 选择面板未显示');
          }
        }
      }
    } else {
      console.log('   ❌ 任务看板未弹出');
    }
  } else {
    console.log('   ❌ 电脑物件不存在');
  }

  // 打印所有错误
  const errors = logs.filter(l => l.startsWith('ERROR') || l.includes('未定义') || l.includes('undefined'));
  if (errors.length > 0) {
    console.log('\n❌ 发现的错误:');
    errors.forEach(e => console.log(`   ${e}`));
  } else {
    console.log('\n✅ 未发现明显错误');
  }

  await browser.close();
})();
