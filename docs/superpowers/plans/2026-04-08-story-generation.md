# 剧情生成系统 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 executing-plans 逐任务实现此计划。

**目标：** 实现任务剧情动态生成，老王用市场数据生成开场对话，支线任务根据市场热点触发。

**架构：** 新增剧情引擎模块处理动态剧情生成，扩展现有对话模板支持市场数据注入，前端集成动态对话API。

**技术栈：** Node.js + Express，模板引擎（字符串替换），模拟市场数据

---

## 文件结构

```
game/
├── server/
│   ├── utils/
│   │   └── storyEngine.js     # 新增：剧情引擎
│   ├── routes/
│   │   └── tasks.js           # 修改：添加支线任务生成
│   └── dialogs/
│       └── mentor.js          # 修改：添加动态剧情生成
├── public/
│   └── js/
│       └── ui.js              # 修改：集成动态对话
```

---

### 任务 1：创建剧情引擎模块

**文件：**
- 创建：`game/server/utils/storyEngine.js`

- [ ] **步骤 1：创建剧情引擎**

```javascript
// game/server/utils/storyEngine.js

/**
 * 剧情引擎
 * 根据市场数据生成动态剧情
 */

const MARKET_EVENTS = [
  { type: 'surge', threshold: 3, template: '【{variety}】今天大涨{change}%，多头狂欢！' },
  { type: 'plunge', threshold: -3, template: '【{variety}】暴跌{change}%，不少人的账户估计在滴血。' },
  { type: 'volatile', threshold: 2, template: '【{variety}】波动剧烈，日内振幅{change}%，短线机会来了。' },
  { type: 'quiet', threshold: 0.5, template: '【{variety}】波澜不惊，只有{change}%的波动，这种行情最磨人。' }
];

const STORY_HOOKS = {
  // 任务开场剧情钩子
  taskIntroHooks: [
    {
      condition: (market) => market.change > 2,
      content: '说到这个，今天【{variety}】涨了{change}%，正好可以用这个做例子。\n\n'
    },
    {
      condition: (market) => market.change < -2,
      content: '今天的【{variety}】跌了{change}%，惨不忍睹。\n\n这正好是学习的好机会。\n\n'
    },
    {
      condition: (market) => Math.abs(market.change) <= 0.5,
      content: '今天市场比较平静，【{variety}】只有{change}%的波动。\n\n这种行情最适合打好基础。\n\n'
    }
  ],
  
  // 支线任务触发条件
  sideQuestTriggers: [
    {
      id: 'market-surge',
      check: (markets) => markets.some(m => m.change > 4),
      generate: (markets) => {
        const hot = markets.find(m => m.change > 4);
        return {
          id: 'side-surge-' + Date.now(),
          name: '暴涨之后',
          description: `【${hot.name}】今天暴涨${hot.change.toFixed(1)}%，去分析一下背后的原因。`,
          type: 'side',
          reward: { experience: 30, skillPoints: 1 },
          variety: hot.code
        };
      }
    },
    {
      id: 'market-plunge',
      check: (markets) => markets.some(m => m.change < -4),
      generate: (markets) => {
        const hot = markets.find(m => m.change < -4);
        return {
          id: 'side-plunge-' + Date.now(),
          name: '暴跌求生',
          description: `【${hot.name}】暴跌${Math.abs(hot.change).toFixed(1)}%，这正是检验风控的时候。`,
          type: 'side',
          reward: { experience: 30, skillPoints: 1 },
          variety: hot.code
        };
      }
    },
    {
      id: 'high-volatility',
      check: (markets) => markets.filter(m => Math.abs(m.change) > 2).length >= 3,
      generate: (markets) => {
        const volatile = markets.filter(m => Math.abs(m.change) > 2);
        return {
          id: 'side-volatile-' + Date.now(),
          name: '波动捕捉',
          description: `今天有${volatile.length}个品种波动超过2%，找找其中的规律。`,
          type: 'side',
          reward: { experience: 25, skillPoints: 1 }
        };
      }
    }
  ]
};

/**
 * 根据市场数据生成任务开场剧情
 */
function generateTaskStory(task, marketData) {
  // 选择一个相关品种
  const relevantVariety = selectRelevantVariety(task, marketData);
  
  // 找到匹配的剧情钩子
  const hook = STORY_HOOKS.taskIntroHooks.find(h => h.condition(relevantVariety));
  
  let storyIntro = '';
  if (hook) {
    storyIntro = hook.content
      .replace('{variety}', relevantVariety.name)
      .replace('{change}', Math.abs(relevantVariety.change).toFixed(2));
  }
  
  return {
    variety: relevantVariety,
    introText: storyIntro,
    marketContext: {
      code: relevantVariety.code,
      name: relevantVariety.name,
      change: relevantVariety.change
    }
  };
}

/**
 * 选择与任务相关的品种
 */
function selectRelevantVariety(task, marketData) {
  // 简单策略：选择波动最大的品种
  const sorted = [...marketData].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return sorted[0] || marketData[0];
}

/**
 * 检查并生成支线任务
 */
function checkSideQuests(marketData) {
  const sideQuests = [];
  
  for (const trigger of STORY_HOOKS.sideQuestTriggers) {
    if (trigger.check(marketData)) {
      const quest = trigger.generate(marketData);
      sideQuests.push(quest);
    }
  }
  
  return sideQuests;
}

/**
 * 生成市场变化摘要
 */
function generateMarketSummary(marketData) {
  const gainers = marketData.filter(m => m.change > 2);
  const losers = marketData.filter(m => m.change < -2);
  
  const parts = [];
  
  if (gainers.length > 0) {
    const topGainer = gainers.sort((a, b) => b.change - a.change)[0];
    parts.push(`【${topGainer.name}】领涨${topGainer.change.toFixed(1)}%`);
  }
  
  if (losers.length > 0) {
    const topLoser = losers.sort((a, b) => a.change - b.change)[0];
    parts.push(`【${topLoser.name}】领跌${Math.abs(topLoser.change).toFixed(1)}%`);
  }
  
  if (parts.length === 0) {
    parts.push('市场整体平稳，没有太大波动');
  }
  
  return parts.join('，');
}

/**
 * 生成用户登录时的市场提醒
 */
function generateLoginReminder(marketData, lastLoginDays) {
  const summary = generateMarketSummary(marketData);
  
  const templates = [
    {
      condition: (days) => days >= 3,
      text: `好几天没来了！这几天${summary}。别懒了，该干活了。`
    },
    {
      condition: (days) => days >= 1,
      text: `昨天没来，${summary}。今天补上！`
    },
    {
      condition: (days) => days < 1,
      text: `回来了？${summary}。继续练吧。`
    }
  ];
  
  const template = templates.find(t => t.condition(lastLoginDays)) || templates[2];
  return template.text;
}

module.exports = {
  generateTaskStory,
  checkSideQuests,
  generateMarketSummary,
  generateLoginReminder,
  STORY_HOOKS
};
```

- [ ] **步骤 2：验证语法**

运行：`node -c server/utils/storyEngine.js`
预期：无语法错误

---

### 任务 2：扩展老王对话模板

**文件：**
- 修改：`game/server/dialogs/mentor.js`

- [ ] **步骤 1：添加动态剧情生成函数**

在 `mentor.js` 末尾添加：

```javascript
/**
 * 生成带市场数据的任务开场对话
 */
function generateDynamicTaskIntro(task, storyData) {
  const baseTemplate = generateTaskIntro(task.name, task.description, task.chapter || '教程');
  
  // 在对话前插入市场背景
  const marketContext = storyData.introText;
  const enhancedContent = marketContext + baseTemplate.content;
  
  return {
    ...baseTemplate,
    content: enhancedContent,
    marketContext: storyData.marketContext
  };
}

/**
 * 生成用户登录时的市场提醒对话
 */
function generateLoginDialog(marketReminder) {
  return {
    avatar: '👨',
    content: marketReminder,
    buttons: [
      { text: '继续', value: 'continue', primary: true }
    ]
  };
}

module.exports = {
  // ... 现有导出
  generateDynamicTaskIntro,
  generateLoginDialog
};
```

---

### 任务 3：扩展任务 API 支持支线任务

**文件：**
- 修改：`game/server/routes/tasks.js`

- [ ] **步骤 1：添加支线任务生成接口**

在 `tasks.js` 中添加：

```javascript
const storyEngine = require('../utils/storyEngine');
const marketRoute = require('./market');

/**
 * GET /api/tasks/side-quests - 获取支线任务
 */
router.get('/side-quests', async (req, res) => {
  try {
    // 获取市场数据
    const marketResult = await new Promise((resolve) => {
      // 模拟调用 market 路由
      const varieties = [
        { code: 'RB', name: '螺纹钢', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
        { code: 'I', name: '铁矿石', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
        { code: 'HC', name: '热卷', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
        { code: 'J', name: '焦炭', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
        { code: 'JM', name: '焦煤', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
        { code: 'CU', name: '铜', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
        { code: 'AL', name: '铝', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
        { code: 'AU', name: '黄金', exchange: 'SHFE', change: (Math.random() - 0.5) * 6 }
      ];
      resolve({ varieties });
    });
    
    const sideQuests = storyEngine.checkSideQuests(marketResult.varieties);
    
    res.json({
      success: true,
      data: {
        quests: sideQuests,
        marketSummary: storyEngine.generateMarketSummary(marketResult.varieties)
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
```

- [ ] **步骤 2：验证语法**

运行：`node -c server/routes/tasks.js`
预期：无语法错误

---

### 任务 4：前端 API 扩展

**文件：**
- 修改：`game/public/js/api.js`

- [ ] **步骤 1：添加剧情相关 API 方法**

在 `api.js` 中添加：

```javascript
/**
 * 获取支线任务
 */
async getSideQuests() {
  return this.get('/tasks/side-quests');
},

/**
 * 获取动态任务开场
 */
async getTaskStoryIntro(taskId) {
  return this.get(`/tasks/${taskId}/story-intro`);
}
```

---

### 任务 5：前端集成动态剧情

**文件：**
- 修改：`game/public/js/ui.js`

- [ ] **步骤 1：修改任务开始流程**

找到 `startTask` 方法，修改为使用动态对话：

```javascript
async startTask(task) {
  // 获取动态剧情
  let storyIntro = '';
  try {
    const marketData = await window.GameAPI.getMarket();
    // 简单模拟：选择波动最大的品种
    const hotMarket = marketData.varieties.sort((a, b) => 
      Math.abs(b.change) - Math.abs(a.change)
    )[0];
    
    storyIntro = hotMarket.change > 2 
      ? `说到这个，今天【${hotMarket.name}】涨了${hotMarket.change.toFixed(1)}%，正好可以用这个做例子。\n\n`
      : hotMarket.change < -2
      ? `今天的【${hotMarket.name}】跌了${Math.abs(hotMarket.change).toFixed(1)}%，惨不忍睹。这正好是学习的好机会。\n\n`
      : '';
  } catch (e) {
    console.log('获取市场数据失败，使用默认开场');
  }

  const result = await this.showDialog({
    avatar: '👨',
    content: storyIntro + `任务【${task.name}】即将开始。\n\n${task.description || ''}\n\n准备好了吗？`,
    buttons: [
      { text: '开始任务', value: 'start', primary: true },
      { text: '取消', value: 'cancel' }
    ]
  });

  if (result === 'start') {
    await window.GameState.set('tasks.current', task.id);

    if (task.chapter) {
      window.open(`../website/content/${task.chapter}.html`, '_blank');
    }

    setTimeout(() => this.completeTask(task), 500);
  }
}
```

- [ ] **步骤 2：添加支线任务渲染方法**

在 `ui.js` 中添加：

```javascript
async renderSideQuests(container) {
  try {
    const result = await window.GameAPI.getSideQuests();
    const quests = result.data.quests;
    
    if (quests.length === 0) {
      return;
    }
    
    const card = document.createElement('div');
    card.className = 'card side-quests-card';
    card.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">🎯 支线任务</h3>
        <span class="card-badge">市场热点</span>
      </div>
      <div class="side-quests-list"></div>
    `;
    
    const list = card.querySelector('.side-quests-list');
    quests.forEach(quest => {
      const questEl = document.createElement('div');
      questEl.className = 'side-quest-item';
      questEl.innerHTML = `
        <div class="quest-name">${quest.name}</div>
        <div class="quest-desc">${quest.description}</div>
        <div class="quest-reward">
          <span>⭐ ${quest.reward.experience}经验</span>
          <span>🌟 ${quest.reward.skillPoints}技能点</span>
        </div>
      `;
      questEl.onclick = () => this.startSideQuest(quest);
      list.appendChild(questEl);
    });
    
    container.appendChild(card);
  } catch (e) {
    console.error('获取支线任务失败:', e);
  }
}

async startSideQuest(quest) {
  const result = await this.showDialog({
    avatar: '👨',
    content: `发现支线任务：【${quest.name}】\n\n${quest.description}\n\n完成后可获得：\n⭐ ${quest.reward.experience} 经验值\n🌟 ${quest.reward.skillPoints} 技能点`,
    buttons: [
      { text: '接受任务', value: 'accept', primary: true },
      { text: '稍后再说', value: 'later' }
    ]
  });
  
  if (result === 'accept') {
    // 标记任务为进行中
    const currentSideQuests = window.GameState.get().tasks.sideQuests || [];
    await window.GameState.set('tasks.sideQuests', [...currentSideQuests, quest.id]);
    
    this.showReward({
      title: '任务已接受',
      items: [
        { icon: '📋', text: quest.name }
      ]
    });
  }
}
```

---

### 任务 6：添加支线任务样式

**文件：**
- 修改：`game/public/css/game.css`

- [ ] **步骤 1：添加支线任务样式**

```css
/* 支线任务卡片 */
.side-quests-card {
  margin-top: 20px;
  border: 1px solid var(--accent-gold);
}

.side-quests-card .card-badge {
  background: var(--accent-gold);
  color: var(--bg-deep);
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
}

.side-quests-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.side-quest-item {
  padding: 16px;
  background: var(--bg-elevated);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--transition-fast);
  border: 1px solid transparent;
}

.side-quest-item:hover {
  border-color: var(--accent-gold);
  transform: translateX(4px);
}

.side-quest-item .quest-name {
  font-weight: 600;
  color: var(--accent-gold);
  margin-bottom: 4px;
}

.side-quest-item .quest-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.side-quest-item .quest-reward {
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  gap: 16px;
}
```

---

### 任务 7：集成测试

**文件：**
- 创建：`game/test-story.js`

- [ ] **步骤 1：创建测试脚本**

```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  console.log('测试剧情生成系统...\n');

  await page.goto('http://localhost:3001', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 处理欢迎对话框
  const dialog = await page.$('.dialog-overlay');
  if (dialog) {
    await page.click('.dialog-btn.primary');
    await page.waitForTimeout(500);
    const reward = await page.$('.reward-overlay');
    if (reward) await page.click('.reward-box .dialog-btn');
    await page.waitForTimeout(500);
  }

  // 测试1：检查任务开场是否有市场数据
  console.log('测试1：任务开场剧情');
  const taskContent = await page.$eval('.task-list', el => el.textContent);
  console.log('任务列表内容:', taskContent.substring(0, 100));

  // 点击第一个任务开始按钮
  const startBtn = await page.$('.task-action');
  if (startBtn) {
    await startBtn.click();
    await page.waitForTimeout(1000);

    const dialogContent = await page.$eval('.dialog-content', el => el.textContent);
    console.log('开场对话:', dialogContent.substring(0, 150));

    // 检查是否包含市场相关内容
    if (dialogContent.includes('今天') || dialogContent.includes('涨') || dialogContent.includes('跌')) {
      console.log('✅ 任务开场包含市场动态');
    } else {
      console.log('⚠️ 任务开场未包含市场动态（可能市场平静）');
    }

    // 关闭对话框
    await page.click('.dialog-btn:last-child');
    await page.waitForTimeout(500);
  }

  // 测试2：检查支线任务API
  console.log('\n测试2：支线任务API');
  const sideQuestsResponse = await page.evaluate(async () => {
    const res = await fetch('http://localhost:3001/api/tasks/side-quests');
    return await res.json();
  });
  
  console.log('支线任务数量:', sideQuestsResponse.data?.quests?.length || 0);
  console.log('市场摘要:', sideQuestsResponse.data?.marketSummary || '无');
  
  if (sideQuestsResponse.success) {
    console.log('✅ 支线任务API正常');
  } else {
    console.log('❌ 支线任务API异常');
  }

  // 截图
  await page.screenshot({ path: 'test-story.png' });
  console.log('\n截图保存: test-story.png');

  if (errors.length === 0) {
    console.log('\n✅ 所有测试通过');
  } else {
    console.log('\n❌ 发现错误：');
    errors.forEach(e => console.log('  -', e));
  }

  await browser.close();
})();
```

- [ ] **步骤 2：运行测试**

运行：`node test-story.js`
预期：所有测试通过

- [ ] **步骤 3：Commit**

```bash
git add server/utils/storyEngine.js server/dialogs/mentor.js server/routes/tasks.js public/js/api.js public/js/ui.js public/css/game.css
git commit -m "feat: add story generation system with dynamic market context"
```

---

## 自检

**规格覆盖度：**
- ✅ 主线任务剧情用实时数据填充 - 任务1、5
- ✅ 支线任务动态生成 - 任务3、5
- ✅ 市场变化提醒 - 任务1
- ✅ 任务开场对话 - 任务5

**占位符扫描：** 无禁止模式

**类型一致性：** API响应结构统一为 `{ success, data }`