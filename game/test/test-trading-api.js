const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('🧪 开始测试交易 API 与撮合逻辑...');

  const latestKline = await prisma.kline.findFirst({
    where: { code: 'RB0' },
    orderBy: { timestamp: 'desc' }
  });
  const baseTs = latestKline?.timestamp
    ? new Date(latestKline.timestamp).getTime()
    : Date.now();

  await prisma.kline.create({
    data: {
      code: 'RB0',
      open: 3500,
      high: 3510,
      low: 3490,
      close: 3500,
      volume: 1000,
      timestamp: new Date(baseTs + 60 * 1000)
    }
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  try {
    const testUser = `p3_trading_${Date.now()}`;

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
    await page.fill('#nickname', 'TradingTester');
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

    console.log('📈 开仓：市价开多 RB0 x10 @ 10x');
    const openResp = await context.request.post(`${BASE_URL}/api/trading/order`, {
      data: {
        code: 'RB0',
        direction: 'LONG',
        action: 'OPEN',
        quantity: 10,
        leverage: 10
      }
    });
    const openRes = await openResp.json();

    if (!openRes.success) {
      console.error('❌ 开仓失败:', openRes);
      process.exit(1);
    }
    if (openRes.data.position.quantity !== 10) {
      console.error('❌ 开仓后持仓数量异常:', openRes.data.position);
      process.exit(1);
    }

    console.log('✅ 开仓成功，余额:', openRes.data.balance);

    const posResp1 = await context.request.get(`${BASE_URL}/api/trading/positions`);
    const posRes1 = await posResp1.json();
    if (!posRes1.success || !posRes1.data || posRes1.data.length !== 1) {
      console.error('❌ 获取持仓失败:', posRes1);
      process.exit(1);
    }

    await prisma.kline.create({
      data: {
        code: 'RB0',
        open: 3900,
        high: 3910,
        low: 3890,
        close: 3900,
        volume: 1200,
        timestamp: new Date(baseTs + 2 * 60 * 1000)
      }
    });

    console.log('📉 平仓：市价平多 RB0 x5');
    const closeResp = await context.request.post(`${BASE_URL}/api/trading/order`, {
      data: {
        code: 'RB0',
        direction: 'LONG',
        action: 'CLOSE',
        quantity: 5
      }
    });
    const closeRes = await closeResp.json();

    if (!closeRes.success) {
      console.error('❌ 平仓失败:', closeRes);
      process.exit(1);
    }
    if (closeRes.data.position.quantity !== 5) {
      console.error('❌ 平仓后持仓数量异常:', closeRes.data.position);
      process.exit(1);
    }
    if (!(closeRes.data.realizedPnl > 0)) {
      console.error('❌ 平仓盈利应大于 0:', closeRes.data.realizedPnl);
      process.exit(1);
    }

    console.log('✅ 平仓成功，实现盈亏:', closeRes.data.realizedPnl, '余额:', closeRes.data.balance);

    const posResp2 = await context.request.get(`${BASE_URL}/api/trading/positions`);
    const posRes2 = await posResp2.json();
    if (!posRes2.success || posRes2.data.length !== 1 || posRes2.data[0].quantity !== 5) {
      console.error('❌ 平仓后持仓查询异常:', posRes2);
      process.exit(1);
    }

    console.log('🎉 交易 API 测试通过');
  } catch (e) {
    console.error('❌ 测试出错:', e);
    process.exit(1);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

run();
