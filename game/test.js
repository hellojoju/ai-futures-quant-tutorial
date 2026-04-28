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
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle', timeout: 10000 });
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'test-screenshot.png' });
  console.log('截图保存到: test-screenshot.png');

  const appContent = await page.$eval('#app', el => el.innerHTML).catch(() => '无法获取 #app 内容');
  console.log('\n=== 页面内容 ===');
  console.log(appContent.substring(0, 800));

  if (errors.length > 0) {
    console.log('\n=== 控制台错误 ===');
    errors.forEach(e => console.log('ERROR:', e));
  } else {
    console.log('\n=== 无控制台错误 ===');
  }

  await browser.close();
})();