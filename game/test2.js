const { chromium } = require('playwright');

(async () => {
  // 使用已安装的chromium，设置channel参数
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium'  // 使用系统chromium
  }).catch(async () => {
    // 如果失败，尝试使用默认路径
    console.log('尝试使用默认chromium...');
    return await chromium.launch({ headless: true });
  });

  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    console.log('Console:', msg.type(), msg.text());
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', error => {
    console.log('PageError:', error.message);
    errors.push(error.message);
  });

  console.log('打开页面: http://localhost:3001');
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle', timeout: 15000 });

  // 等待JS执行
  await page.waitForTimeout(5000);

  // 截图
  await page.screenshot({ path: 'test-screenshot.png' });
  console.log('截图保存到: test-screenshot.png');

  // 获取页面内容
  const appContent = await page.$eval('#app', el => el.innerHTML).catch(() => '无法获取 #app 内容');
  console.log('\n=== 页面内容 ===');
  console.log(appContent.substring(0, 1000));

  if (errors.length > 0) {
    console.log('\n=== 控制台错误 ===');
    errors.forEach(e => console.log('ERROR:', e));
  } else {
    console.log('\n=== 无控制台错误 ===');
  }

  await browser.close();
})();