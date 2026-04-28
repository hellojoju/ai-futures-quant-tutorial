const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTest() {
  console.log('🧪 开始测试新闻 Ticker...');

  // 1. 造一些假的新闻数据
  const now = new Date();
  await prisma.news.deleteMany({});
  await prisma.news.createMany({
    data: [
      { title: '测试新闻1：螺纹钢大跌', content: '测试内容1', source: 'System Monitor', level: 'urgent', variety: 'RB', timestamp: new Date(now.getTime() - 1000 * 60), releaseAt: new Date(now.getTime() - 1000 * 60) },
      { title: '测试新闻2：铁矿石震荡', content: '测试内容2', source: 'System Monitor', level: 'warning', variety: 'I', timestamp: new Date(now.getTime() - 1000 * 120), releaseAt: new Date(now.getTime() - 1000 * 120) }
    ]
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true
  });
  
  // Disable cache by routing all requests and continuing
  await context.route('**/*', route => route.continue());
  
  const page = await context.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.setDefaultTimeout(30000);

  try {
    // 注册并进入游戏
    const testUser = `p2_news_${Date.now()}`;
    
    // First clear any previous state
    await context.clearCookies();
    
    await page.goto(`${BASE_URL}/login.html`, { timeout: 30000 });
    await delay(2000);
    try {
        await page.evaluate(() => {
            const btn = document.querySelector('#switchLink');
            if(btn) btn.click();
        });
        await delay(500);
    } catch(e) {}
    
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'NewsTester');
    await page.fill('#password', 'test123456');
    await page.click('#submitBtn');
    await delay(3000);

    // Click continue dialogs if present
    try {
        const dialogBtn = await page.$('.dialog-btn.primary');
        if (dialogBtn) await dialogBtn.click();
        await delay(1000);
        const rewardBtn = await page.$('.reward-overlay .dialog-btn.primary');
        if (rewardBtn) await rewardBtn.click();
        await delay(1000);
    } catch(e) {}

    // 检查 Ticker
    await delay(3000); // Wait for scene enter and fetch

    // Try to click into desk scene if not there yet
    try {
        await page.evaluate(() => {
            if (window.SceneManager) {
                window.SceneManager.switchTo('desk');
            }
        });
        await delay(2000);
    } catch(e) {}

    // 强制刷新一次新闻条，避免拿到首屏旧缓存/旧会话下的兜底内容
    try {
      await page.evaluate(async () => {
        const scene = window.SceneManager?.currentScene;
        if (scene && typeof scene.renderNewsTicker === 'function') {
          await scene.renderNewsTicker();
        }
      });
      await delay(2000);
    } catch (e) {}

    const apiNews = await page.evaluate(async () => {
      const res = await fetch('/api/market/news', { credentials: 'include' });
      const json = await res.json().catch(() => null);
      return { status: res.status, json };
    });

    const apiTitles = Array.isArray(apiNews?.json?.data) ? apiNews.json.data.map(item => String(item.title || '')) : [];
    if (apiNews?.status !== 200 || apiTitles.length === 0) {
      console.error('❌ 新闻 API 返回异常:', JSON.stringify(apiNews));
      await page.screenshot({ path: 'test-news-ticker-fail.png' });
      process.exit(1);
    }

    const tickerHtmls = await page.$$eval('.news-ticker-container', nodes => nodes.map(node => node.innerHTML));
    if (tickerHtmls.length > 0) {
      const html = tickerHtmls[tickerHtmls.length - 1];
      const renderedAllTitles = apiTitles.every((title) => html.includes(title));
      if (renderedAllTitles) {
        console.log('✅ 新闻 Ticker 渲染成功并且与 API 数据一致');
        
        // 测试点击新闻详情
        const clicked = await page.evaluate(() => {
          const tickers = document.querySelectorAll('.news-ticker-container');
          const latest = tickers[tickers.length - 1];
          const item = latest?.querySelector('.interactable-news');
          if (!item) return false;
          item.click();
          return true;
        });
        if (clicked) {
          await delay(1000);
          const dialog = await page.$('.dialog-overlay');
          if (dialog) {
            console.log('✅ 点击新闻成功弹出详情对话框！');
            await page.click('.dialog-btn');
          } else {
            throw new Error('点击新闻未能弹出详情对话框');
          }
        }
      } else {
        console.error('❌ 新闻 Ticker 渲染了，但内容不对:', html);
        await page.screenshot({ path: 'test-news-ticker-fail.png' });
        process.exit(1);
      }
    } else {
      console.error('❌ 未找到新闻 Ticker 元素 (.news-ticker-container)');
      await page.screenshot({ path: 'test-news-ticker-fail.png' });
      process.exit(1);
    }
  } catch (e) {
    console.error('测试出错:', e.message);
    process.exit(1);
  } finally {
    await browser.close();
    // 清理测试数据
    await prisma.news.deleteMany({
      where: { title: { startsWith: '测试新闻' } }
    });
    await prisma.$disconnect();
  }
}

runTest();
