const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const { evaluatePositionsForCode } = require('../server/services/risk-engine');

const prisma = new PrismaClient();

const PORT = process.env.TEST_PORT || 3001;
const BASE_URL = `http://localhost:${PORT}`;

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function runTest() {
  console.log('🧪 开始交易全链路集成测试 (E2E) ...');
  const browser = await chromium.launch();
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  
  // Disable cache
  await context.route('**/*', route => route.continue());
  
  const page = await context.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
  
  const testUsername = 'test_e2e_trader_' + Date.now();
  
  try {
    // 1. 登录
    console.log(`[1] 注册新账号: ${testUsername}`);
    await page.goto(`${BASE_URL}/login.html`);
    await delay(2000);
    const switchLink = await page.$('#switchLink');
    if (switchLink) {
        await switchLink.click();
    }
    await delay(300);
    await page.fill('#username', testUsername);
    await page.fill('#nickname', 'Trader Test');
    await page.fill('#password', '123456');
    await page.click('#submitBtn');
    
    await page.waitForURL('**/game.html', { timeout: 10000 });
    await page.waitForTimeout(3000);
    
    // 关闭可能的新手引导
    console.log('[1.1] 处理新手弹窗...');
    for (let i = 0; i < 3; i++) {
      try {
        const dialogBtn = await page.$('.dialog-btn.primary');
        if (dialogBtn) await dialogBtn.click();
        await page.waitForTimeout(1000);
        
        const rewardBtn = await page.$('.reward-overlay .dialog-btn.primary');
        if (rewardBtn) await rewardBtn.click();
        await page.waitForTimeout(1000);
      } catch(e) {}
    }
    
    // 2. 打开交易终端
    console.log('[2] 打开交易终端...');
    const canShow = await page.evaluate(() => {
      if (window.TradingTerminal) {
        window.TradingTerminal.show();
        return true;
      }
      return false;
    });
    if (!canShow) throw new Error('window.TradingTerminal 未定义');
    
    await page.waitForTimeout(2000);
    const terminalVisible = await page.evaluate(() => {
      const el = document.querySelector('.trading-terminal-overlay');
      return el && el.classList.contains('active');
    });
    
    if (!terminalVisible) {
      throw new Error('交易终端未能打开');
    }
    console.log('✅ 交易终端已打开');
    
    // 3. 下单 (做多 RB0)
    console.log('[3] 下单做多...');
    // 选择做多
    await page.evaluate(() => {
      const btn = document.querySelector('#tt-direction .trading-terminal-seg-btn[data-value="LONG"]');
      if (btn) btn.click();
    });
    
    // 点击市价开仓
    await page.evaluate(() => {
      const openBtn = document.querySelector('.trading-terminal-action.is-long[data-action="open"]');
      if (openBtn) openBtn.click();
    });
    
    await page.waitForTimeout(2000);
    
    // 验证持仓是否出现
    const hasPosition = await page.evaluate(() => {
      const pos = document.querySelector('.trading-terminal-pos');
      return !!pos;
    });
    
    if (!hasPosition) {
      await page.screenshot({ path: 'test_error.png' });
      throw new Error('下单后未能生成持仓UI');
    }
    console.log('✅ 持仓创建成功');
    
    // 4. 后台制造极端行情，触发爆仓
    console.log('[4] 制造极端行情，模拟暴跌触发爆仓...');
    
    // 给系统反应时间，确保订单已落库
    await delay(1000);
    
    // 直接调用风控引擎：价格暴跌 50%
    const currentPrice = 3500; // 假设基准价
    const crashPrice = currentPrice * 0.5;
    
    const result = await evaluatePositionsForCode('RB0', crashPrice, { maintenanceRate: 0.5 });
    console.log(`✅ 风控引擎执行完毕，扫描: ${result.checked}, 爆仓: ${result.liquidated}`);
    
    // 检查数据库
    const user = await prisma.user.findUnique({ where: { username: testUsername } });
    if (user) {
      const count = await prisma.tradeRecord.count({ where: { userId: user.id, action: 'LIQUIDATE' }});
      console.log(`✅ 数据库中的爆仓记录数: ${count}`);
    }
    
    if (result.liquidated === 0) {
      console.warn('⚠️ 警告：风控引擎未触发爆仓。可能是该品种目前没有持仓或行情未穿仓。');
    }
    
    // 强制前端刷新
    await page.evaluate(() => {
      if (window.GameState) {
        window.GameState.reload();
      }
    });
    
    // 5. 等待前端心跳 (5s) 并检测弹窗
    console.log('[5] 等待前端心跳轮询获取爆仓状态...');
    
    let dialogText = null;
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(1000);
      dialogText = await page.evaluate(() => {
        const dialog = document.querySelector('.dialog-content');
        return dialog ? dialog.innerText : null;
      });
      if (dialogText && dialogText.includes('爆仓')) break;
    }
    
    if (dialogText && dialogText.includes('爆仓')) {
      console.log('✅ 成功检测到前端爆仓警告弹窗！');
    } else {
      await page.screenshot({ path: 'test_error_liquidation.png' });
      throw new Error('前端未能弹出爆仓警告，弹窗内容为: ' + dialogText);
    }
    
    console.log('🎉 交易全链路 E2E 测试通过！');
    
  } catch (error) {
    console.error('❌ E2E 测试失败:', error);
    process.exit(1);
  } finally {
    // 清理测试数据
    const user = await prisma.user.findUnique({ where: { username: testUsername }});
    if (user) {
      await prisma.user.delete({ where: { id: user.id }});
    }
    await prisma.$disconnect();
    await browser.close();
  }
}

runTest();
