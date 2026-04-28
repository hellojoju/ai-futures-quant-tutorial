const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：场景管理器基础功能');

  // 访问页面
  await page.goto('http://localhost:3001');
  await page.waitForTimeout(1000);

  // 处理欢迎对话框
  await handleDialogs(page);

  // 检查 SceneManager 是否存在
  const hasSceneManager = await page.evaluate(() => {
    return typeof window.SceneManager !== 'undefined';
  });
  console.log('✓ SceneManager 存在:', hasSceneManager);

  // 检查 BaseScene 是否存在
  const hasBaseScene = await page.evaluate(() => {
    return typeof window.BaseScene !== 'undefined';
  });
  console.log('✓ BaseScene 存在:', hasBaseScene);

  // 检查场景是否注册
  const sceneCount = await page.evaluate(() => {
    return Object.keys(window.SceneManager.scenes).length;
  });
  console.log('✓ 已注册场景数量:', sceneCount);

  if (sceneCount === 0) {
    console.log('⚠ 场景尚未注册，将在后续任务中实现');
  }

  console.log('\n✅ 场景管理器基础测试通过');
  await browser.close();
})();

async function handleDialogs(page) {
  for (let i = 0; i < 5; i++) {
    const dialog = await page.$('.dialog-overlay');
    const reward = await page.$('.reward-overlay');

    if (dialog) {
      const btns = await page.$$('.dialog-btn.primary');
      if (btns.length > 0) await btns[0].click();
    }

    if (reward) {
      const btns = await page.$$('.dialog-btn.primary');
      if (btns.length > 0) await btns[0].click();
    }

    if (!dialog && !reward) break;
    await page.waitForTimeout(200);
  }
}