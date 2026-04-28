const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const { evaluatePositionsForCode } = require('../server/services/risk-engine');

const prisma = new PrismaClient();
const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('🧪 开始测试高级订单与滑点机制...');

  const now = Date.now();
  const testCode = 'ADV_TEST_' + now;

  await prisma.kline.create({
    data: {
      code: testCode,
      open: 1000, high: 1050, low: 950, close: 1000, volume: 1000,
      timestamp: new Date()
    }
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const testUser = `adv_trader_${now}`;
    await context.clearCookies();
    await page.goto(`${BASE_URL}/login.html`, { waitUntil: 'domcontentloaded' });
    await delay(1000);

    const switchLink = await page.$('#switchLink');
    if (switchLink) {
      try { await switchLink.click({ force: true }); await delay(500); } catch (e) {}
    }

    await page.fill('#username', testUser);
    await page.fill('#nickname', 'AdvTrader');
    await page.fill('#password', '123456');
    await page.click('#submitBtn');
    
    await page.waitForURL('**/game.html');
    await delay(1000);

    await prisma.user.update({
      where: { username: testUser },
      data: { money: 1000000 }
    });

    console.log('✅ 用户登录成功，准备发起限价单请求');

    // 测试限价挂单
    const res1 = await page.evaluate(async (code) => {
      const res = await fetch('/api/trading/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code, direction: 'LONG', action: 'OPEN', type: 'LIMIT', price: 950, quantity: 10, leverage: 10
        })
      });
      return res.json();
    }, testCode);

    if (!res1.success) throw new Error('限价挂单失败: ' + res1.error);
    console.log('✅ 限价单 (LIMIT OPEN LONG 950) 挂单成功，订单状态: PENDING');

    // 检查挂单列表
    const pendingOrders = await page.evaluate(async () => {
      const res = await fetch('/api/trading/orders/pending', { credentials: 'include' });
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new Error('API returns non-JSON: ' + text.substring(0, 100));
      }
    });
    if (pendingOrders.data.length !== 1) throw new Error('挂单未正确出现在列表中');
    console.log('✅ 挂单列表检查通过');

    // 模拟行情跌至 950 以下触发成交
    await evaluatePositionsForCode(testCode, 940);
    console.log('✅ 模拟行情跌至 940，触发风控引擎处理挂单');

    // 检查持仓和挂单
    const userPos = await prisma.position.findFirst({ where: { code: testCode, direction: 'LONG', status: 'OPEN' } });
    if (!userPos || userPos.quantity !== 10) throw new Error('限价单未能正确成交转换为持仓');
    console.log('✅ 限价单成功转换为持仓！');

    const pendingAfter = await prisma.order.count({ where: { code: testCode, status: 'PENDING' } });
    if (pendingAfter !== 0) throw new Error('成交后订单状态未更新');

    // 测试滑点 (大单市价)
    const res2 = await page.evaluate(async (code) => {
      const res = await fetch('/api/trading/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code, direction: 'SHORT', action: 'OPEN', type: 'MARKET', quantity: 100, leverage: 10
        })
      });
      return res.json();
    }, testCode);

    if (!res2.success) throw new Error('市价大单失败: ' + res2.error);
    
    // 基础价 1000，100手产生 0.5% 滑点，做空滑点向下，成交价应该是 995
    if (res2.data.executePrice > 995.1) throw new Error('未正确计算滑点惩罚, 实际成交价: ' + res2.data.executePrice);
    console.log('✅ 大额市价单成功触发滑点惩罚，成交价: ' + res2.data.executePrice);

    console.log('🎉 所有高级订单与滑点机制测试通过！');
  } catch (error) {
    console.error('❌ 测试失败:', error);
    process.exit(1);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

run();