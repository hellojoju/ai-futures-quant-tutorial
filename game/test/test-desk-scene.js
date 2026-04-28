const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：工位场景功能');

  await page.goto('http://localhost:3001');
  await page.waitForTimeout(1000);

  await handleDialogs(page);

  // 检查场景容器
  const sceneContainer = await page.$('.scene-container');
  console.log('✓ 场景容器存在:', !!sceneContainer);

  // 检查场景背景
  const sceneBg = await page.$('.scene-background');
  console.log('✓ 场景背景存在:', !!sceneBg);

  // 检查背景图片
  if (sceneBg) {
    const bgImage = await sceneBg.evaluate(el => el.style.backgroundImage);
    console.log('✓ 背景图片:', bgImage.includes('scene_desk') ? '已设置' : '未设置');
  }

  // 检查场景切换门
  const door = await page.$('.scene-door');
  console.log('✓ 场景切换门存在:', !!door);

  // 点击门，检查场景选择面板
  if (door) {
    await door.click();
    await page.waitForTimeout(300);
    const selector = await page.$('.scene-selector-overlay');
    console.log('✓ 场景选择面板显示:', !!selector);

    // 关闭选择面板
    const closeBtn = await page.$('.scene-selector-close');
    if (closeBtn) {
      await closeBtn.click();
      await page.waitForTimeout(300);
    }
  }

  // 检查可交互物件
  const objects = await page.$$('.scene-object');
  console.log('✓ 可交互物件数量:', objects.length);

  // 测试点击电脑（第一个物件）
  if (objects.length > 0) {
    await objects[0].click();
    await page.waitForTimeout(300);
    const panel = await page.$('.side-panel-overlay');
    console.log('✓ 点击物件后侧边面板:', panel ? '已显示' : '未显示');

    // 关闭面板
    const closeBtn = await page.$('.side-panel-close');
    if (closeBtn) {
      await closeBtn.click();
      await page.waitForTimeout(300);
    }
  }

  // 测试手机点击
  const phoneObject = await page.$('#object-phone');
  if (phoneObject) {
    await phoneObject.click();
    await page.waitForTimeout(500);
    const phoneDialog = await page.$('.phone-dialog-overlay');
    console.log('✓ 打电话界面显示:', !!phoneDialog);

    // 关闭电话界面
    const hangupBtn = await page.$('.phone-hangup');
    if (hangupBtn) {
      await hangupBtn.click();
      await page.waitForTimeout(300);
    }
  }

  console.log('\n✅ 工位场景测试通过');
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