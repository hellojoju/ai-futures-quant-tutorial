const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // 拦截错误
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('[PAGE ERROR]', msg.text());
  });
  page.on('pageerror', err => console.log('[PAGE EXCEPTION]', err.message));
  
  const base = 'http://localhost:3001';
  const user = 'kline_e2e_' + Date.now();
  await page.goto(base + '/login.html');
  const switchLink = await page.$('#switchLink');
  if (switchLink) await switchLink.click();
  await page.fill('#username', user);
  await page.fill('#nickname', 'KlineTesterE2E');
  await page.fill('#password', '123456');
  await page.click('#submitBtn');
  
  await page.waitForURL('**/game.html', { timeout: 10000 });
  await page.waitForTimeout(1500); // 等待场景系统初始化

  // 跳转到交易大厅并打开行情看板
  await page.evaluate(() => {
    window.SceneManager.switchTo('trading-floor');
    setTimeout(() => {
      window.SceneManager.currentScene.onObjectClick({ action: 'market' });
    }, 500);
  });
  
  await page.waitForSelector('#market-dashboard', { state: 'visible', timeout: 5000 });
  await page.waitForSelector('#md-chart canvas', { state: 'visible', timeout: 5000 });
  
  const initialCanvasHasChart = await page.evaluate(() => {
    const chart = document.getElementById('md-chart');
    return chart && chart.querySelector('canvas') != null;
  });
  
  console.log('✅ 初始化图表:', initialCanvasHasChart);

  // 切换周期测试
  console.log('切换周期到 5m...');
  await page.click('button[data-period="5m"]');
  await page.waitForTimeout(1000); // 等待重绘
  
  const afterSwitchHasChart = await page.evaluate(() => {
    const chart = document.getElementById('md-chart');
    return chart && chart.querySelector('canvas') != null;
  });
  console.log('✅ 切换 5m 周期图表:', afterSwitchHasChart);

  // 验证 WebSocket/SSE 实时更新能力
  console.log('正在验证 SSE 推送对 K 线的影响...');
  const klineUpdated = await page.evaluate(() => {
    return new Promise((resolve) => {
      if (!window.MarketDashboard.candleSeries) {
        resolve(false);
        return;
      }
      
      // 模拟接收到新的 SSE 推送
      const quoteEvent = new MessageEvent('quote', {
        data: JSON.stringify({
          code: 'RB0',
          price: 3600,
          high: 3650,
          low: 3450,
          volume: 5000,
          timestamp: Date.now()
        })
      });
      window.MarketDashboard.eventSource.dispatchEvent(quoteEvent);
      
      // 验证 lastCandle 是否被更新
      setTimeout(() => {
        const lc = window.MarketDashboard.lastCandle;
        resolve(lc && lc.close === 3600);
      }, 500);
    });
  });
  
  console.log('✅ 实时跳动 (SSE Tick-to-Kline):', klineUpdated);

  await browser.close();
})();
