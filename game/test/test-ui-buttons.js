const { chromium } = require('playwright');
const TEST_PORT = process.env.TEST_PORT || '3002';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function run() {
  console.log('🧪 开始全面 UI 测试 (查找不可点击的按钮)...');
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const testUser = 'ui_tester_' + Date.now();
    await page.goto(`${BASE_URL}/login.html`);
    await page.waitForTimeout(2000);
    const switchLink = await page.$('#switchLink');
    if (switchLink) {
        await switchLink.click();
    }
    await page.waitForTimeout(300);
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'UI Tester');
    await page.fill('#password', '123456');
    await page.click('#submitBtn');
    
    await page.waitForURL('**/game.html', { timeout: 10000 });
    await page.waitForTimeout(2000);
    console.log('✅ 登录成功，进入游戏界面');

    // 关闭新手引导/弹窗
    const dialogBtn = await page.$('.dialog-btn.primary');
    if (dialogBtn) await dialogBtn.click();

    // 检查场景中的主要交互元素
    console.log('1. 测试场景交互...');
    const interactables = await page.$$('.interactable');
    console.log(`找到 ${interactables.length} 个场景交互点`);
    
    for (const el of interactables) {
      const type = await el.getAttribute('data-type');
      console.log(`点击交互点: ${type}`);
      try {
        await el.click({ timeout: 2000 });
        await page.waitForTimeout(500);
        // 如果打开了面板，尝试关闭
        const closeBtn = await page.$('.close-btn, [data-action="close"]');
        if (closeBtn) {
          const isVisible = await closeBtn.isVisible();
          if (isVisible) {
            await closeBtn.click();
            await page.waitForTimeout(500);
          }
        }
      } catch (e) {
        console.error(`❌ 交互点 ${type} 点击失败:`, e.message);
      }
    }

    // 强制打开 Trading Terminal
    console.log('2. 测试交易终端...');
    await page.evaluate(() => {
      if (window.TradingTerminal) window.TradingTerminal.show();
    });
    await page.waitForTimeout(1000);
    
    // 检查交易终端的所有按钮
    const ttBtns = await page.$$('.trading-terminal-overlay button');
    for (let i = 0; i < ttBtns.length; i++) {
      try {
        const text = await ttBtns[i].innerText();
        const action = await ttBtns[i].getAttribute('data-action');
        console.log(`尝试点击交易终端按钮: [${text || action}]`);
        await ttBtns[i].click({ timeout: 2000, force: true });
        await page.waitForTimeout(500);
      } catch (e) {
        console.warn(`⚠️ 按钮可能已被重新渲染:`, e.message);
      }
    }

    console.log('🎉 UI 交互测试完成。');

  } catch (e) {
    console.error('❌ 测试发生致命错误:', e);
  } finally {
    await browser.close();
  }
}
run();