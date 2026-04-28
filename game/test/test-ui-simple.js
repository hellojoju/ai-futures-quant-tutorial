const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  console.log('=== UI 刷新测试 ===\n');
  console.log('1. 打开游戏页面...');

  try {
    await page.goto('http://localhost:51958/game.html', { timeout: 10000 });
    await page.waitForTimeout(2000);

    // 获取初始经验值和资金
    const getStats = async () => {
      const header = await page.$('.game-header');
      if (!header) return null;

      const text = await header.evaluate(el => el.textContent);
      const expMatch = text.match(/经验值[^\d]*(\d+)/);
      const moneyMatch = text.match(/¥([\d,]+)/);

      return {
        experience: expMatch ? parseInt(expMatch[1]) : 0,
        money: moneyMatch ? parseInt(moneyMatch[1].replace(/,/g, '')) : 0
      };
    };

    // 等待游戏加载
    await page.waitForSelector('.game-header', { timeout: 5000 });

    const initialStats = await getStats();
    console.log('初始状态:', initialStats);

    // 打开控制台，执行状态更新
    console.log('\n2. 模拟状态更新...');
    await page.evaluate(() => {
      // 直接调用 GameState 更新
      if (window.GameState) {
        window.GameState.set('experience', 100);
        window.GameState.set('money', 50000);
      }
    });

    await page.waitForTimeout(1000);

    const updatedStats = await getStats();
    console.log('更新后状态:', updatedStats);

    // 验证
    if (updatedStats) {
      console.log('\n=== 验证结果 ===');
      console.log(`经验值: ${initialStats.experience} → ${updatedStats.experience}`);
      console.log(`虚拟资金: ${initialStats.money} → ${updatedStats.money}`);

      if (updatedStats.experience === 100 && updatedStats.money === 50000) {
        console.log('\n✅ UI 刷新功能正常！');
      } else {
        console.log('\n⚠️ UI 可能未正确刷新');
      }
    }

  } catch (e) {
    console.error('测试出错:', e.message);
  }

  await page.waitForTimeout(2000);
  await browser.close();
})();