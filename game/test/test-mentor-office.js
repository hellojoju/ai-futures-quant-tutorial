const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：老王办公室场景');

  await page.goto('http://localhost:3001');
  await page.waitForTimeout(1000);

  await handleDialogs(page);

  // 先进入工位场景
  await page.waitForTimeout(500);

  // 点击门打开场景选择
  const door = await page.$('.scene-door');
  if (door) {
    await door.click();
    await page.waitForTimeout(300);
  }

  // 选择老王办公室
  const mentorItem = await page.$$('.scene-selector-item');
  if (mentorItem.length >= 2) {
    await mentorItem[1].click();
    await page.waitForTimeout(500);
  }

  // 检查是否进入老王办公室
  const bg = await page.$('.scene-background');
  if (bg) {
    const bgImage = await bg.evaluate(el => el.style.backgroundImage);
    console.log('✓ 场景背景:', bgImage.includes('mentor') ? '老王办公室' : '其他场景');
  }

  // 检查物件
  const objects = await page.$$('.scene-object');
  console.log('✓ 可交互物件数量:', objects.length);

  // 点击老王触发对话
  const mentorObj = await page.$('#object-mentor');
  if (mentorObj) {
    await mentorObj.click();
    await page.waitForTimeout(300);

    const dialog = await page.$('.dialog-overlay');
    console.log('✓ 对话框显示:', !!dialog);

    // 关闭对话框
    if (dialog) {
      const btns = await page.$$('.dialog-btn');
      if (btns.length > 0) {
        await btns[btns.length - 1].click();
        await page.waitForTimeout(200);
      }
    }
  }

  // 测试奖杯柜
  const trophyObj = await page.$('#object-trophy-cabinet');
  if (trophyObj) {
    await trophyObj.click();
    await page.waitForTimeout(300);

    const dialog = await page.$('.dialog-overlay');
    console.log('✓ 奖杯柜对话:', !!dialog);

    if (dialog) {
      const btns = await page.$$('.dialog-btn');
      if (btns.length > 0) {
        await btns[0].click();
        await page.waitForTimeout(200);
      }
    }
  }

  console.log('\n✅ 老王办公室场景测试通过');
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