const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  let passed = 0;
  let failed = 0;

  console.log('='.repeat(50));
  console.log('量化交易养成游戏 - 场景化UI完整测试');
  console.log('='.repeat(50));

  try {
    // 测试1: 页面加载
    console.log('\n[测试1] 页面加载');
    await page.goto('http://localhost:3001');
    await page.waitForTimeout(1000);
    console.log('  ✓ 页面加载成功');
    passed++;

    // 处理欢迎对话框
    await handleDialogs(page);

    // 测试2: SceneManager 存在
    console.log('\n[测试2] SceneManager 检查');
    const hasSceneManager = await page.evaluate(() => typeof window.SceneManager !== 'undefined');
    if (hasSceneManager) {
      console.log('  ✓ SceneManager 存在');
      passed++;
    } else {
      console.log('  ✗ SceneManager 不存在');
      failed++;
    }

    // 测试3: 场景数量
    console.log('\n[测试3] 场景注册检查');
    const sceneCount = await page.evaluate(() => Object.keys(window.SceneManager.scenes).length);
    console.log(`  已注册场景: ${sceneCount} 个`);
    if (sceneCount >= 6) {
      console.log('  ✓ 场景数量正确');
      passed++;
    } else {
      console.log('  ✗ 场景数量不足');
      failed++;
    }

    // 测试4: 工位场景
    console.log('\n[测试4] 工位场景');
    const deskScene = await page.$('.scene-container');
    if (deskScene) {
      console.log('  ✓ 场景容器存在');
      passed++;

      const objects = await page.$$('.scene-object');
      console.log(`  物件数量: ${objects.length}`);
      if (objects.length >= 3) {
        console.log('  ✓ 物件数量正确');
        passed++;
      } else {
        console.log('  ✗ 物件数量不足');
        failed++;
      }
    } else {
      console.log('  ✗ 场景容器不存在');
      failed++;
    }

    // 测试5: 场景切换门
    console.log('\n[测试5] 场景切换门');
    const door = await page.$('.scene-door');
    if (door) {
      console.log('  ✓ 场景切换门存在');
      passed++;

      await door.click();
      await page.waitForTimeout(300);

      const selector = await page.$('.scene-selector-overlay');
      if (selector) {
        console.log('  ✓ 场景选择面板显示');
        passed++;
      } else {
        console.log('  ✗ 场景选择面板未显示');
        failed++;
      }

      // 关闭选择面板
      const closeBtn = await page.$('.scene-selector-close');
      if (closeBtn) {
        await closeBtn.click();
        await page.waitForTimeout(300);
      }
    } else {
      console.log('  ✗ 场景切换门不存在');
      failed++;
    }

    // 测试6: 打电话功能
    console.log('\n[测试6] 打电话功能');
    const phoneObj = await page.$('#object-phone');
    if (phoneObj) {
      await phoneObj.click();
      await page.waitForTimeout(500);

      const phoneDialog = await page.$('.phone-dialog-overlay');
      if (phoneDialog) {
        console.log('  ✓ 打电话界面显示');
        passed++;

        const hangupBtn = await page.$('.phone-hangup');
        if (hangupBtn) {
          await hangupBtn.click();
          await page.waitForTimeout(300);
        }
      } else {
        console.log('  ✗ 打电话界面未显示');
        failed++;
      }
    } else {
      console.log('  ✗ 手机物件不存在');
      failed++;
    }

    // 测试7: 切换到老王办公室
    console.log('\n[测试7] 老王办公室场景');
    const door2 = await page.$('.scene-door');
    if (door2) {
      await door2.click();
      await page.waitForTimeout(300);

      const items = await page.$$('.scene-selector-item');
      if (items.length >= 2) {
        await items[1].click();
        await page.waitForTimeout(500);

        const bg = await page.$('.scene-background');
        if (bg) {
          const bgImage = await bg.evaluate(el => el.style.backgroundImage);
          if (bgImage.includes('mentor')) {
            console.log('  ✓ 成功切换到老王办公室');
            passed++;
          } else {
            console.log('  ✗ 场景背景错误');
            failed++;
          }
        }
      }
    }

    // 测试8: 老王对话
    console.log('\n[测试8] 与老王对话');
    const mentorObj = await page.$('#object-mentor');
    if (mentorObj) {
      await mentorObj.click();
      await page.waitForTimeout(500);

      const dialog = await page.$('.dialog-overlay');
      if (dialog) {
        console.log('  ✓ 对话框显示');
        passed++;

        // 关闭对话框
        const btns = await page.$$('.dialog-btn');
        if (btns.length > 0) {
          await btns[btns.length - 1].click();
          await page.waitForTimeout(200);
        }
      } else {
        console.log('  ✗ 对话框未显示');
        failed++;
      }
    }

    // 测试9: 切换到资料室
    console.log('\n[测试9] 资料室场景');
    const door3 = await page.$('.scene-door');
    if (door3) {
      await door3.click();
      await page.waitForTimeout(300);

      const items = await page.$$('.scene-selector-item');
      if (items.length >= 3) {
        await items[2].click();
        await page.waitForTimeout(500);

        const bg = await page.$('.scene-background');
        if (bg) {
          const bgImage = await bg.evaluate(el => el.style.backgroundImage);
          if (bgImage.includes('library')) {
            console.log('  ✓ 成功切换到资料室');
            passed++;
          } else {
            console.log('  ✗ 场景背景错误');
            failed++;
          }
        }
      }
    }

    // 测试10: 资料室教程
    console.log('\n[测试10] 教程功能');
    const bookshelf = await page.$('#object-bookshelf-main');
    if (bookshelf) {
      await bookshelf.click();
      await page.waitForTimeout(300);

      const panel = await page.$('.side-panel-overlay');
      if (panel) {
        console.log('  ✓ 教程面板显示');
        passed++;

        const closeBtn = await page.$('.side-panel-close');
        if (closeBtn) {
          await closeBtn.click();
          await page.waitForTimeout(300);
        }
      } else {
        console.log('  ✗ 教程面板未显示');
        failed++;
      }
    }

  } catch (e) {
    console.error('测试执行错误:', e.message);
    failed++;
  }

  console.log('\n' + '='.repeat(50));
  console.log(`测试结果: 通过 ${passed}, 失败 ${failed}`);
  console.log('='.repeat(50));

  await browser.close();

  process.exit(failed > 0 ? 1 : 0);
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