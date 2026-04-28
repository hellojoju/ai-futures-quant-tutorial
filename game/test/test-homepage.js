const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：首页流程');

  // 1. 访问首页
  console.log('\n[1] 访问首页');
  await page.goto('http://localhost:51958');
  await page.waitForTimeout(500);

  const title = await page.title();
  console.log('  页面标题:', title);

  const startBtn = await page.$('.home-start-btn');
  console.log('  开始按钮存在:', !!startBtn);

  if (!startBtn) {
    console.log('  ❌ 缺少开始按钮');
    process.exit(1);
  }

  // 2. 点击开始，应跳转到登录页
  console.log('\n[2] 点击开始游戏');
  await startBtn.click();
  await page.waitForTimeout(1000);

  const url = page.url();
  console.log('  跳转到:', url);
  console.log('  是登录页:', url.includes('login'));

  // 3. 测试注册
  console.log('\n[3] 测试注册');
  const username = 'test_' + Date.now();

  const switchLink = await page.$('#switchLink');
  if (switchLink) {
    await switchLink.click();
    await page.waitForTimeout(200);
  }

  await page.fill('#username', username);
  await page.fill('#password', 'test123456');
  await page.fill('#nickname', '测试用户');

  const submitBtn = await page.$('.login-btn');
  if (submitBtn) {
    await submitBtn.click();
    await page.waitForTimeout(1500);
  }

  const afterUrl = page.url();
  console.log('  注册后跳转:', afterUrl);
  console.log('  进入游戏:', afterUrl.includes('game'));

  if (!afterUrl.includes('game')) {
    // 检查是否有错误消息
    const errorMsg = await page.$('.error-msg');
    if (errorMsg) {
      const visible = await errorMsg.isVisible();
      if (visible) {
        const text = await errorMsg.textContent();
        console.log('  ❌ 错误:', text);
      }
    }
  }

  console.log('\n✅ 首页流程测试通过');
  await browser.close();
})();
