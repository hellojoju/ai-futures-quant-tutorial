const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('🧪 开始测试交易终端 UI...');

  const now = Date.now();
  await prisma.kline.create({
    data: {
      code: 'RB0',
      open: 3500,
      high: 3510,
      low: 3490,
      close: 3500,
      volume: 1000,
      timestamp: new Date(now - 60 * 1000)
    }
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  try {
    const testUser = `p3_ui_${Date.now()}`;
    await context.clearCookies();
    await page.goto(`${BASE_URL}/login.html`, { waitUntil: 'domcontentloaded' });
    await delay(1500);

    const switchLink = await page.$('#switchLink');
    if (switchLink) {
      try {
        await switchLink.click({ force: true });
        await delay(500);
      } catch (e) {}
    }

    await page.fill('#username', testUser);
    await page.fill('#nickname', 'UITerminal');
    await page.fill('#password', 'test123456');
    await page.click('#submitBtn');
    await delay(3000);

    try {
      const dialogBtn = await page.$('.dialog-btn.primary');
      if (dialogBtn) await dialogBtn.click();
      await delay(500);
      const rewardBtn = await page.$('.reward-overlay .dialog-btn.primary');
      if (rewardBtn) await rewardBtn.click();
      await delay(500);
    } catch (e) {}

    await delay(2000);

    const canShow = await page.evaluate(() => {
      if (window.TradingTerminal) {
        window.TradingTerminal.show();
        return true;
      }
      return false;
    });
    if (!canShow) {
      console.error('❌ window.TradingTerminal 未定义');
      process.exit(1);
    }
    await delay(800);

    const overlay = await page.$('.trading-terminal-overlay.active');
    if (!overlay) {
      console.error('❌ 交易终端未打开');
      process.exit(1);
    }

    await page.fill('#tt-qty', '1');
    await page.fill('#tt-lev', '10');
    await page.click('.trading-terminal-action.is-long');
    await delay(1200);

    const hint = await page.textContent('#tt-hint');
    if (!hint || !hint.includes('成交价')) {
      console.error('❌ 下单后未出现成交提示:', hint);
      process.exit(1);
    }

    const positions = await page.$$('.trading-terminal-pos');
    if (!positions || positions.length === 0) {
      console.error('❌ 下单后持仓未渲染');
      process.exit(1);
    }

    console.log('🎉 交易终端 UI 测试通过');
  } catch (e) {
    console.error('❌ 测试出错:', e);
    process.exit(1);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

run();
