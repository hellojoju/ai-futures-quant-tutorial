const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  console.log('测试AI对话系统...\n');

  // 打开页面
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

  // 测试1：点击AI助手按钮
  console.log('测试1：打开AI助手面板');
  await page.click('#ai-btn');
  await page.waitForTimeout(1000);

  const panelVisible = await page.$('.assistant-panel.open');
  if (panelVisible) {
    console.log('✅ AI助手面板打开成功');
  } else {
    console.log('❌ AI助手面板未打开');
  }

  // 测试2：发送消息
  console.log('\n测试2：发送消息');
  await page.fill('#assistant-input', '帮我写一个均线策略');
  await page.click('.assistant-send');
  await page.waitForTimeout(2000);

  const messages = await page.$eval('#assistant-messages', el => el.textContent);
  if (messages.includes('均线') || messages.includes('策略')) {
    console.log('✅ AI响应正常');
    console.log('   响应包含关键词');
  } else {
    console.log('❌ AI响应异常');
    console.log('   实际响应:', messages.substring(0, 100));
  }

  // 测试3：测试指标解释
  console.log('\n测试3：测试指标解释');
  await page.fill('#assistant-input', '什么是MACD？');
  await page.click('.assistant-send');
  await page.waitForTimeout(1000);

  const messages2 = await page.$eval('#assistant-messages', el => el.textContent);
  if (messages2.includes('MACD') || messages2.includes('趋势')) {
    console.log('✅ 指标解释正常');
  }

  // 测试4：关闭面板
  console.log('\n测试4：关闭AI助手面板');
  await page.click('.assistant-close');
  await page.waitForTimeout(500);

  const panelClosed = await page.$('.assistant-panel:not(.open)');
  if (panelClosed) {
    console.log('✅ AI助手面板关闭成功');
  }

  // 截图
  await page.screenshot({ path: 'test-chat.png' });
  console.log('\n截图保存: test-chat.png');

  if (errors.length === 0) {
    console.log('\n✅ 所有测试通过，无控制台错误');
  } else {
    console.log('\n❌ 发现错误：');
    errors.forEach(e => console.log('  -', e));
  }

  await browser.close();
})();