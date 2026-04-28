const { chromium } = require('playwright');
const TEST_PORT = process.env.TEST_PORT || '3002';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function run() {
  console.log('🧪 开始全面 UI 测试...');
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    const testUser = 'ui_sys_tester_' + Date.now();
    await page.goto(`${BASE_URL}/login.html`);
    const switchLink = await page.$('#switchLink');
    if (switchLink) await switchLink.click();
    await page.waitForTimeout(300);
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'System Tester');
    await page.fill('#password', '123456');
    await page.click('#submitBtn');
    
    await page.waitForURL('**/game.html', { timeout: 10000 });
    console.log('✅ 登录成功');

    // 简单点击资料室的互动
    const navItems = await page.$$('.nav-item');
    for (let nav of navItems) {
      const sceneId = await nav.getAttribute('data-scene');
      if (sceneId === 'library') {
        await nav.click();
        await page.waitForTimeout(1000);
        console.log('进入资料室...');
        const libBtns = await page.$$('.interactable');
        for (let btn of libBtns) {
          const type = await btn.getAttribute('data-type');
          console.log(`点击: ${type}`);
          await btn.click();
          await page.waitForTimeout(1000);
          
          if (type === 'quiz') {
            const btns = await page.$$('.dialog-btn');
            for(let b of btns) {
              const txt = await b.innerText();
              if (txt.includes('开始')) await b.click();
            }
            await page.waitForTimeout(500);
          }
        }
      }
    }
  } catch (e) {
    console.error(e);
  } finally {
    await browser.close();
  }
}
run();
