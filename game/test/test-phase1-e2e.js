const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const path = require('path');

const prisma = new PrismaClient();
const BASE_URL = 'http://localhost:3001';

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTests() {
  console.log('🧪 开始 Phase 1 E2E 测试...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  let passed = 0;
  let failed = 0;

  try {
    // 1. 注册新用户
    console.log('测试1: 注册新用户...');
    await page.goto(`${BASE_URL}/login.html`);
    await delay(2000);
    const switchLink = await page.$('#switchLink');
    if (switchLink) {
        await switchLink.click();
    }
    await delay(300);

    const testUser = `p1_test_${Date.now()}`;
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'P1测试用户');
    await page.fill('#password', 'test123456');
    await page.click('#submitBtn');
    await delay(2000);

    if (page.url().includes('game.html')) {
      console.log(`  ✅ 注册成功（用户: ${testUser}）`);
      passed++;
      
      // Update database to unlock quest_3
      const user = await prisma.user.findFirst({ where: { username: testUser } });
      if (user) {
         let progress = await prisma.userProgress.findUnique({ where: { userId: user.id } });
         if (!progress) {
             progress = await prisma.userProgress.create({ data: { userId: user.id, questProgress: {} } });
         }
         const questProgress = progress.questProgress || {};
         // To unlock quest_3, quest_2 must be completed (or whatever the unlockCondition is)
         questProgress['quest_1'] = { status: 'completed', completed: true };
         questProgress['quest_2'] = { status: 'completed', completed: true };
         await prisma.userProgress.update({
             where: { userId: user.id },
             data: { questProgress }
         });
         console.log('  ✅ 数据库已修改，解锁 quest_3');
      }
    } else {
      console.log('  ❌ 注册失败');
      failed++;
    }

    // 处理欢迎/奖励弹窗
    const startBtn = await page.$('.dialog-btn.primary').catch(() => null);
    if (startBtn) {
      await startBtn.click();
      await delay(1000);
    }
    const continueBtn = await page.$('.reward-overlay .dialog-btn.primary').catch(() => null);
    if (continueBtn) {
      await continueBtn.click();
      await delay(1000);
    }

    // 2. 检查 marketDay API (Step 1)
    console.log('\n测试2: 检查 marketDay API...');
    const marketDayRes = await page.evaluate(async () => {
      try {
        const res = await fetch('/api/market/day', { credentials: 'include' });
        return await res.json();
      } catch (e) {
        return { success: false, error: e.message };
      }
    });

    if (marketDayRes.success && marketDayRes.data && marketDayRes.data.theme) {
      console.log('  ✅ marketDay API 正常');
      passed++;
    } else {
      console.log('  ❌ marketDay API 异常:', marketDayRes);
      failed++;
    }

    // 3. 检查工位 marketDay 卡片 (Step 2)
    console.log('\n测试3: 检查工位卡片...');
    await delay(3000); // 等待场景加载完成
    const marketWidget = await page.$('.desk-marketday-widget');
    if (marketWidget) {
      const widgetHtml = await page.innerHTML('.desk-marketday-widget');
      if (widgetHtml.includes('今日机会') || widgetHtml.includes('中层目标')) {
         console.log('  ✅ 工位 marketDay 卡片渲染正常');
         passed++;
      } else {
         console.log('  ❌ 工位 marketDay 卡片内容不完整');
         failed++;
      }
    } else {
      console.log('  ❌ 未找到工位 marketDay 卡片');
      failed++;
    }

    // 4. 检查资料室信息入口 (Step 3)
    console.log('\n测试4: 检查资料室入口...');
    // 切换到资料室
    await page.evaluate(() => {
      if (window.SceneManager) {
        window.SceneManager.switchTo('library');
      }
    });
    await delay(2000);
    
    // 打开终端面板
    const newsError = await page.evaluate(async () => {
      try {
        if (window.SceneManager && window.SceneManager.currentScene) {
          await window.SceneManager.currentScene.showNews();
          return null;
        }
        return 'SceneManager 或 currentScene 不存在';
      } catch (e) {
        return e.message;
      }
    });
    
    if (newsError) {
      console.log('  ❌ showNews 抛错:', newsError);
    }
    
    await delay(2000);

    const libraryTerminal = await page.$('.library-terminal');
    if (libraryTerminal) {
      console.log('  ✅ 资料室信息终端渲染正常');
      passed++;
    } else {
      console.log('  ❌ 未找到资料室信息终端');
      failed++;
    }

    // 验证资料查询API
    const libraryRes = await page.evaluate(async () => {
      try {
        const res = await fetch('/api/market/library', { credentials: 'include' });
        return await res.json();
      } catch (e) {
        return { success: false, error: e.message };
      }
    });

    if (libraryRes.success && libraryRes.data && libraryRes.data.contracts) {
      console.log('  ✅ 资料查询 API 正常');
      passed++;
    } else {
      console.log('  ❌ 资料查询 API 异常');
      failed++;
    }

    // 5. 检查 quest runtime 与 postmortem (Step 4)
    console.log('\n测试5: 检查 runtime 和 postmortem...');
    
    // 模拟执行一个任务的 interact 与 submit，再触发 postmortem
    const postmortemRes = await page.evaluate(async () => {
      try {
        // First start the quest
        await fetch('/api/quest/quest_3/start', { method: 'POST', credentials: 'include' });
        
        // Mock a task completion for quest_3
        const res = await fetch('/api/quest/quest_3/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            evidence: { profit: 1000 }
          }),
          credentials: 'include'
        });
        const data = await res.json();
        
        // Check runtime
        const runtimeRes = await fetch('/api/quest/quest_3/runtime', { credentials: 'include' });
        const runtimeData = await runtimeRes.json();
        
        let panelShown = false;
        // Show panel (do not await, it blocks until user clicks close)
        if (window.PostmortemPanel) {
           window.PostmortemPanel.show({
             quest: { name: '期现套利基础' },
             summary: { score: 100, grade: 'A', passed: true },
             submitData: data.data || {},
             runtimeData: runtimeData.data || {}
           });
           // wait a bit for DOM to render
           await new Promise(r => setTimeout(r, 500));
           panelShown = !!document.querySelector('.postmortem-overlay');
           
           // Click close to clean up
           const closeBtn = document.querySelector('.postmortem-close');
           if (closeBtn) closeBtn.click();
        }

        return { 
          submitSuccess: data.success, 
          runtimeSuccess: runtimeData.success,
          panelShown 
        };
      } catch (e) {
        return { error: e.message };
      }
    });

    if (postmortemRes.submitSuccess && postmortemRes.runtimeSuccess && postmortemRes.panelShown) {
       console.log('  ✅ quest runtime 和 postmortem 验证通过');
       passed++;
    } else {
       console.log('  ❌ quest runtime/postmortem 验证失败:', postmortemRes);
       failed++;
    }

  } catch (error) {
    console.error('测试执行出错:', error.message);
    failed++;
  }

  await browser.close();
  await prisma.$disconnect();

  console.log('\n========================================');
  console.log(`测试结果: 通过 ${passed}, 失败 ${failed}`);
  console.log('========================================\n');

  return { passed, failed };
}

runTests().then(result => {
  process.exit(result.failed > 0 ? 1 : 0);
});
