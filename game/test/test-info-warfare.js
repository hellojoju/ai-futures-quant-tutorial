const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('🧪 开始测试情报黑市与新闻延迟系统...');

  const now = Date.now();
  const testCode = 'INFO_TEST_' + now;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const testUser = `info_trader_${now}`;
    // 前端注册

    const releaseTime = new Date(Date.now() + 5 * 60 * 1000);
    const intel = await prisma.news.create({
      data: {
        title: `[内部消息] ${testCode} 看涨信号`,
        content: `内幕消息：${testCode}即将大涨！`,
        source: 'Dark Web',
        level: 'urgent',
        tier: 'T0',
        variety: testCode,
        timestamp: new Date(),
        releaseAt: releaseTime
      }
    });

    await context.clearCookies();
    await page.goto(`${BASE_URL}/login.html`);
    await delay(2000);
    const switchLink = await page.$('#switchLink');
    if (switchLink) {
        await switchLink.click();
    }
    await delay(300);
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'Info Trader');
    await page.fill('#password', '123456');
    await page.click('#submitBtn');
    
    await page.waitForURL('**/game.html', { timeout: 10000 });
    await delay(1000);
    
    await prisma.user.update({
      where: { username: testUser },
      data: { money: 1000000 }
    });

    console.log('✅ 用户登录成功');

    // 1. 获取公开新闻，应该不包含这条 T0
    const publicNews = await page.evaluate(async () => {
      const res = await fetch('/api/market/status');
      return res.json();
    });
    const foundInPublic = publicNews.data?.news?.some(n => n.id === intel.id);
    if (foundInPublic) throw new Error('T0 情报提前泄漏到了公开新闻中');
    console.log('✅ T0 情报成功对公众隐藏 (存在延迟)');

    // 2. 获取暗网情报列表
    const intelList = await page.evaluate(async () => {
      const res = await fetch('/api/market/intel');
      return res.json();
    });
    console.log('API returned:', intelList);
    const foundIntel = intelList.data?.find(i => i.id === intel.id);
    if (!foundIntel || foundIntel.isBought) throw new Error('未能正确获取暗网情报列表或状态错误');
    console.log('✅ 成功获取暗网待购情报');

    // 3. 购买情报
    const buyRes = await page.evaluate(async (newsId) => {
      const res = await fetch('/api/market/intel/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newsId })
      });
      return res.json();
    }, intel.id);
    if (!buyRes.success) throw new Error('情报购买失败: ' + buyRes.error);
    console.log('✅ 情报购买成功');

    // 4. 再次获取，检查内容是否解锁
    const intelListAfter = await page.evaluate(async () => {
      const res = await fetch('/api/market/intel');
      return res.json();
    });
    const boughtIntel = intelListAfter.data?.find(i => i.id === intel.id);
    if (!boughtIntel?.isBought || !boughtIntel.content.includes('即将大涨')) {
      throw new Error('购买后情报内容未正确解锁');
    }
    console.log('✅ 情报内容解锁成功！内容: ' + boughtIntel.content);

    console.log('🎉 信息战系统测试全部通过！');

  } catch (e) {
    console.error('❌ 测试失败:', e);
    process.exit(1);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

run();