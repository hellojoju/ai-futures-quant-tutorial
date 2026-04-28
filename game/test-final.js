const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', error => {
    errors.push(error.message);
  });

  console.log('打开页面: http://localhost:3001');
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(2000);

  // 处理欢迎对话框（如果有）
  const dialogVisible = await page.$('.dialog-overlay').catch(() => null);
  if (dialogVisible) {
    console.log('\n=== 处理欢迎对话框 ===');
    const dialogContent = await page.$eval('.dialog-content', el => el.textContent);
    console.log('对话框内容:', dialogContent.substring(0, 100));

    // 点击"开始"按钮
    await page.click('.dialog-btn.primary');
    await page.waitForTimeout(1000);

    // 处理奖励弹窗
    const rewardVisible = await page.$('.reward-overlay').catch(() => null);
    if (rewardVisible) {
      console.log('奖励弹窗出现');
      await page.click('.reward-box .dialog-btn');
      await page.waitForTimeout(500);
    }
    console.log('欢迎流程完成');
  }

  // 测试首页
  console.log('\n=== 测试首页 ===');
  const header = await page.$eval('.game-header', el => el.textContent);
  console.log('头部内容:', header.substring(0, 80));
  const tasks = await page.$eval('.task-list', el => el.textContent);
  console.log('任务列表:', tasks.substring(0, 80));

  // 测试技能树导航
  console.log('\n=== 测试技能树 ===');
  await page.click('.nav-item:nth-child(2)');
  await page.waitForTimeout(500);
  const skills = await page.$eval('.skill-branches', el => el.textContent);
  console.log('技能树内容:', skills.substring(0, 100));

  // 测试成长墙导航
  console.log('\n=== 测试成长墙 ===');
  await page.click('.nav-item:nth-child(3)');
  await page.waitForTimeout(500);
  const growth = await page.$eval('.growth-wall', el => el.textContent);
  console.log('成长墙内容:', growth.substring(0, 100));

  // 测试市场导航
  console.log('\n=== 测试市场 ===');
  await page.click('.nav-item:nth-child(4)');
  await page.waitForTimeout(1500);
  const market = await page.$eval('#full-market-list', el => el.textContent);
  console.log('市场内容:', market.substring(0, 100));

  // 截图
  await page.screenshot({ path: 'test-final.png', fullPage: true });
  console.log('\n截图保存: test-final.png');

  if (errors.length > 0) {
    console.log('\n=== 控制台错误 ===');
    errors.forEach(e => console.log('ERROR:', e));
  } else {
    console.log('\n✅ 所有测试通过，无控制台错误！');
  }

  await browser.close();
})();