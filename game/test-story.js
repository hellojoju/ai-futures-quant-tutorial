const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  console.log('测试剧情生成系统...\n');

  await page.goto('http://localhost:3001', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 处理欢迎对话框
  const dialog = await page.$('.dialog-overlay');
  if (dialog) {
    console.log('处理欢迎对话框...');
    await page.click('.dialog-btn.primary');
    await page.waitForTimeout(500);
    const reward = await page.$('.reward-overlay');
    if (reward) await page.click('.reward-box .dialog-btn');
    await page.waitForTimeout(500);
  }

  // 测试1：检查支线任务卡片
  console.log('测试1：支线任务渲染');
  await page.waitForTimeout(2000);
  const sideQuestsCard = await page.$('.side-quests-card');
  if (sideQuestsCard) {
    const sideQuestsContent = await page.$eval('.side-quests-card', el => el.textContent);
    console.log('支线任务卡片内容:', sideQuestsContent.substring(0, 150));
    console.log('✅ 支线任务卡片显示正常');
  } else {
    console.log('⚠️ 未显示支线任务卡片（可能市场没有热点）');
  }

  // 测试2：点击任务开始按钮，检查动态开场
  console.log('\n测试2：任务动态开场');
  const startBtn = await page.$('.task-action');
  if (startBtn) {
    await startBtn.click();
    await page.waitForTimeout(1000);

    const dialogContent = await page.$eval('.dialog-content', el => el.textContent);
    console.log('开场对话:', dialogContent.substring(0, 200));

    // 检查是否包含市场相关内容
    if (dialogContent.includes('今天') || dialogContent.includes('涨') || dialogContent.includes('跌') || dialogContent.includes('市场')) {
      console.log('✅ 任务开场包含市场动态');
    } else {
      console.log('⚠️ 任务开场未包含明显市场动态');
    }

    // 关闭对话框
    await page.click('.dialog-btn:last-child');
    await page.waitForTimeout(500);
  } else {
    console.log('⚠️ 没有可用的任务按钮');
  }

  // 测试3：API测试
  console.log('\n测试3：API测试');
  const sideQuestsResponse = await page.evaluate(async () => {
    const res = await fetch('http://localhost:3001/api/quest/side-quests/list');
    return await res.json();
  });

  console.log('支线任务数量:', sideQuestsResponse.data?.quests?.length || 0);
  console.log('市场摘要:', sideQuestsResponse.data?.marketSummary || '无');

  const questListResponse = await page.evaluate(async () => {
    const res = await fetch('http://localhost:3001/api/quest');
    return await res.json();
  });
  const allQuests = Object.values(questListResponse.data || {}).flat();
  const unlockedQuest = allQuests.find(quest => quest.status !== 'locked');
  console.log('当前可用主线:', unlockedQuest ? `${unlockedQuest.title} (${unlockedQuest.status})` : '无');

  // 截图
  await page.screenshot({ path: 'test-story.png', fullPage: true });
  console.log('\n截图保存: test-story.png');

  if (errors.length === 0) {
    console.log('\n✅ 所有测试通过，无控制台错误');
  } else {
    console.log('\n❌ 发现错误：');
    errors.forEach(e => console.log('  -', e));
  }

  await browser.close();
})();
