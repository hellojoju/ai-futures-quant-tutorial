const { chromium } = require('playwright');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const TEST_PORT = process.env.TEST_PORT || '3001';
const BASE_URL = `http://localhost:${TEST_PORT}`;

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTest() {
  console.log('🧪 开始测试 NPC 动态对话系统...');

  // 1. 造一些假的新闻数据
  const now = new Date();
  await prisma.news.deleteMany({});
  await prisma.news.create({
    data: {
      title: '突发：铁矿石暴涨',
      content: '测试内容',
      source: 'System Monitor',
      level: 'urgent',
      variety: 'I',
      timestamp: new Date(now.getTime() - 1000 * 60)
    }
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  try {
    // 注册并进入游戏
    const testUser = `p2_npc_${Date.now()}`;
    await context.clearCookies();
    await page.goto(`${BASE_URL}/login.html`, { waitUntil: 'domcontentloaded' });
    await delay(2000);
    const switchLink = await page.$('#switchLink');
    if (switchLink) {
        try {
            await switchLink.click({ force: true });
            await delay(500);
        } catch(e) {}
    }
    
    await page.fill('#username', testUser);
    await page.fill('#nickname', 'NPCTester');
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

    await delay(3000); // Wait for scene enter

    // 打开手机
    console.log('📱 测试手机对话...');
    await page.evaluate(() => {
        if (window.PhoneDialog) {
            window.PhoneDialog.show();
        }
    });
    await delay(1000);
    
    // 点击日常对话
    const chatBtn = await page.$('button[data-action="chat"]');
    if (chatBtn) {
        await chatBtn.click();
        await delay(2000);
        const dialogContent = await page.$('.dialog-content');
        if (dialogContent) {
            const text = await dialogContent.innerText();
            if (text && text.trim().length >= 8) {
                console.log('✅ 手机日常对话动态生成成功:', text);
            } else {
                console.error('❌ 手机日常对话内容不对:', text);
                process.exit(1);
            }
        }
        
        // 点击对话框的确认按钮
        const dialogOkBtn = await page.$('.dialog-btn.primary');
        if (dialogOkBtn) await dialogOkBtn.click();
        await delay(1000);
    } else {
        console.error('❌ 未找到手机日常对话按钮');
        process.exit(1);
    }

    console.log('🎉 所有 NPC 动态测试通过');
  } catch (e) {
    console.error('测试出错:', e.message);
    process.exit(1);
  } finally {
    await browser.close();
    await prisma.$disconnect();
  }
}

runTest();
