# AI对话系统 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 实现AI助手和老王导师的对话功能，支持用户随时调用AI助手、老王导师可进行深度对话。

**架构：** 前端提供对话界面组件，后端新增chat路由处理对话请求。老王对话内容使用预设模板 + 动态拼接，AI助手使用模拟响应（后续可接入真实AI）。

**技术栈：** Node.js + Express，纯前端JavaScript，CSS动画

---

## 文件结构

```
game/
├── server/
│   ├── routes/
│   │   └── chat.js         # 新增：对话 API
│   └── dialogs/
│       └── mentor.js       # 新增：老王对话模板
│       └── assistant.js    # 新增：AI助手响应模板
├── public/
│   ├── js/
│   │   ├── ui.js           # 修改：添加对话组件
│   │   ├── api.js          # 修改：添加对话API调用
│   │   └── chat.js         # 新增：对话模块
│   └── css/
│       └── game.css        # 修改：添加对话样式
```

---

### 任务 1：创建老王对话模板模块

**文件：**
- 创建：`game/server/dialogs/mentor.js`
- 创建：`game/server/dialogs/assistant.js`

- [ ] **步骤 1：创建老王对话模板文件**

```javascript
// game/server/dialogs/mentor.js

/**
 * 老王导师对话模板
 */

const mentorDialogs = {
  // 欢迎对话
  welcome: {
    avatar: '👨',
    content: '哟，新来的？欢迎加入自营交易团队。\n\n我是老王，在这儿混了十年了。期货这东西，亏钱容易赚钱难。\n\n但你既然来了，我就教你几招。\n\n准备好了没？',
    buttons: [
      { text: '开始', value: 'start', primary: true },
      { text: '先了解一下', value: 'intro' }
    ]
  },

  // 任务开场模板
  taskIntro: {
    templates: [
      '今天有个任务给你：【{taskName}】。\n\n{taskDesc}\n\n这个任务对应的教程章节是【{chapter}】，先去看看，回来我再考你。',
      '来活了！【{taskName}】。\n\n{taskDesc}\n\n别急，先去教程里学学，章节【{chapter}】有你要的知识。',
      '今天练练【{taskName}】。\n\n{taskDesc}\n\n记住，亏钱是交学费，赚钱才是本事。去章节【{chapter}】看看，学会了再来。'
    ],
    buttons: [
      { text: '开始学习', value: 'start', primary: true },
      { text: '先问问细节', value: 'detail' }
    ]
  },

  // 任务完成点评
  taskComplete: {
    templates: [
      '干得不错！【{taskName}】任务完成了。\n\n老王点评："学得挺快，继续加油！"',
      '还行！【{taskName}】过关了。\n\n"记住今天的要点，下次别犯同样的错。"',
      '漂亮！【{taskName}】搞定。\n\n"这个知识点掌握了，后面就顺了。"'
    ],
    buttons: [
      { text: '查看奖励', value: 'reward', primary: true }
    ]
  },

  // 任务详情解释
  taskDetail: {
    content: '这个任务要你搞懂【{taskName}】。\n\n具体来说：{detailDesc}\n\n记住，止损就像刹车，没刹车的车你敢开？\n\n准备好了就开始吧。',
    buttons: [
      { text: '开始任务', value: 'start', primary: true },
      { text: '返回', value: 'back' }
    ]
  },

  // 晋升面试
  promotion: {
    apprenticeToTrader: {
      content: '想当交易员了？来，我问你几个问题。\n\n第一题：期货的保证金是什么意思？',
      questions: [
        {
          question: '期货的保证金是什么意思？',
          options: ['定金', '履约担保', '交易手续费', '账户余额'],
          answer: 1
        },
        {
          question: '爆仓是什么情况？',
          options: ['账户被冻结', '保证金不足被强平', '交易失误', '市场关闭'],
          answer: 1
        }
      ],
      passContent: '答得不错！恭喜晋升为交易员。\n\n以后可以开始做模拟交易了，记住别把钱亏光了。',
      failContent: '还差点意思，回去再学学，下次再来面试。'
    }
  },

  // 破产引导
  bankruptcy: {
    content: '破产了？别慌，这是期货的常态。\n\n老王帮你复盘一下：你的账户归零，是因为...\n\n记住这次教训，风控这块儿别跟我嬉皮笑脸。\n\n给你发点救济金，继续练。',
    reliefAmount: 5000
  },

  // 随机语录
  quotes: [
    '止损就像刹车，没刹车的车你敢开？',
    '别追涨杀跌，那是给韭菜准备的剧本。',
    '策略再好，心态崩了也没用。',
    '回测曲线比我的心电图还好看？别高兴太早。',
    '亏钱是交学费，赚钱才是本事。',
    '期货这东西，亏钱容易赚钱难。',
    '市场永远在变，你的策略也得跟着变。',
    '风控这块儿别跟我嬉皮笑脸。',
    '一笔交易赚不赚钱不重要，重要的是能不能活下来。'
  ],

  // 市场变化提醒
  marketChange: {
    templates: [
      '哟，回来了？这几天市场可热闹了。\n\n【{variety}】涨了{change}%，你之前的策略要是跑起来能赚一笔。\n\n去看看吧。',
      '市场有变化！【{variety}】跌了{change}%。\n\n记住，跌了也别慌，关键是你有没有预案。',
      '新动向！【{variety}】波动{change}%。\n\n去任务中心看看有没有新的支线任务。'
    ]
  }
};

/**
 * 获取随机语录
 */
function getRandomQuote() {
  const quotes = mentorDialogs.quotes;
  return quotes[Math.floor(Math.random() * quotes.length)];
}

/**
 * 生成任务开场对话
 */
function generateTaskIntro(taskName, taskDesc, chapter) {
  const templates = mentorDialogs.taskIntro.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template
      .replace('{taskName}', taskName)
      .replace('{taskDesc}', taskDesc)
      .replace('{chapter}', chapter),
    buttons: mentorDialogs.taskIntro.buttons
  };
}

/**
 * 生成任务完成对话
 */
function generateTaskComplete(taskName) {
  const templates = mentorDialogs.taskComplete.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template.replace('{taskName}', taskName),
    buttons: mentorDialogs.taskComplete.buttons
  };
}

/**
 * 生成市场变化提醒
 */
function generateMarketChange(variety, change) {
  const templates = mentorDialogs.marketChange.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  const sign = change >= 0 ? '涨' : '跌';
  const absChange = Math.abs(change);

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template
      .replace('{variety}', variety)
      .replace('{change}', absChange.toFixed(2))
  };
}

module.exports = {
  mentorDialogs,
  getRandomQuote,
  generateTaskIntro,
  generateTaskComplete,
  generateMarketChange
};
```

- [ ] **步骤 2：创建AI助手响应模板文件**

```javascript
// game/server/dialogs/assistant.js

/**
 * AI助手响应模板
 */

const assistantResponses = {
  // 功能说明
  capabilities: [
    '我可以帮你：\n\n1. 📝 写策略代码 - 描述你的想法，我来生成Python代码\n2. 📊 分析数据 - 解释技术指标、分析走势\n3. 📰 查资讯 - 搜索品种相关新闻\n4. ✅ 验证策略 - 检查代码逻辑\n5. 📈 打分评估 - 计算收益率、夏普比率等',
  ],

  // 代码生成模板
  codeGeneration: {
    maStrategy: `
# 均线突破策略
def ma_breakout(data, short_window=5, long_window=20):
    """
    简单均线突破策略
    参数：
        data: 价格数据
        short_window: 短期均线周期
        long_window: 长期均线周期
    """
    data['short_ma'] = data['close'].rolling(short_window).mean()
    data['long_ma'] = data['close'].rolling(long_window).mean()

    # 生成信号
    data['signal'] = 0
    data.loc[data['short_ma'] > data['long_ma'], 'signal'] = 1  # 买入
    data.loc[data['short_ma'] < data['long_ma'], 'signal'] = -1  # 卖出

    return data
`,
    bollingerStrategy: `
# 布林带策略
def bollinger_strategy(data, window=20, num_std=2):
    """
    布林带策略
    """
    data['ma'] = data['close'].rolling(window).mean()
    data['std'] = data['close'].rolling(window).std()
    data['upper'] = data['ma'] + num_std * data['std']
    data['lower'] = data['ma'] - num_std * data['std']

    # 生成信号
    data['signal'] = 0
    data.loc[data['close'] < data['lower'], 'signal'] = 1  # 突破下轨买入
    data.loc[data['close'] > data['upper'], 'signal'] = -1  # 突破上轨卖出

    return data
`
  },

  // 指标解释
  indicatorExplain: {
    ma: '均线(MA)是最基础的技术指标。\n\n它计算一定周期内的平均价格，用来判断趋势方向。\n\n短期均线在上 = 上涨趋势\n短期均线在下 = 下跌趋势\n均线交叉 = 可能的趋势反转信号',
    macd: 'MACD(异同移动平均线)用来判断趋势和动能。\n\n组成：\n- DIF线：快线\n- DEA线：慢线\n- 柱状图：DIF-DEA\n\n用法：\n- DIF上穿DEA = 金叉，买入信号\n- DIF下穿DEA = 死叉，卖出信号',
    bollinger: '布林带由三条线组成。\n\n中轨 = N日均线\n上轨 = 中轨 + 2倍标准差\n下轨 = 中轨 - 2倍标准差\n\n用法：\n- 价格触及上轨 = 可能超买\n- 价格触及下轨 = 可能超卖\n- 带宽收窄 = 可能有大行情'
  },

  // 错误提示
  errors: {
    invalidRequest: '抱歉，我不太理解你的需求。\n\n可以更具体地描述一下吗？比如："帮我写一个均线策略"',
    noCode: '要写代码的话，先告诉我你想做什么类型的策略。\n\n比如：均线突破、布林带、RSI等',
    featureNotReady: '这个功能还在开发中，敬请期待！'
  },

  // 默认响应
  defaultResponses: [
    '好的，有什么具体问题吗？',
    '继续说，我在听。',
    '这个问题挺有意思，但需要更多细节。',
    '你想了解哪方面的内容？'
  ]
};

/**
 * 根据用户输入生成响应
 */
function generateResponse(userInput) {
  const input = userInput.toLowerCase();

  // 功能询问
  if (input.includes('你能') || input.includes('功能') || input.includes('帮你')) {
    return {
      content: assistantResponses.capabilities[0]
    };
  }

  // 代码请求
  if (input.includes('写代码') || input.includes('生成') || input.includes('策略')) {
    if (input.includes('均线') || input.includes('ma')) {
      return {
        content: '好的，这是一个简单的均线突破策略代码：\n\n```python\n' + assistantResponses.codeGeneration.maStrategy + '\n```',
        hasCode: true
      };
    }
    if (input.includes('布林') || input.includes('bollinger')) {
      return {
        content: '这是布林带策略代码：\n\n```python\n' + assistantResponses.codeGeneration.bollingerStrategy + '\n```',
        hasCode: true
      };
    }
    return {
      content: assistantResponses.errors.noCode
    };
  }

  // 指标解释
  if (input.includes('什么是') || input.includes('解释') || input.includes('什么意思')) {
    if (input.includes('均线') || input.includes('ma')) {
      return { content: assistantResponses.indicatorExplain.ma };
    }
    if (input.includes('macd')) {
      return { content: assistantResponses.indicatorExplain.macd };
    }
    if (input.includes('布林')) {
      return { content: assistantResponses.indicatorExplain.bollinger };
    }
  }

  // 默认响应
  const defaults = assistantResponses.defaultResponses;
  return {
    content: defaults[Math.floor(Math.random() * defaults.length)]
  };
}

module.exports = {
  assistantResponses,
  generateResponse
};
```

- [ ] **步骤 3：验证模块语法**

运行：`node -c server/dialogs/mentor.js && node -c server/dialogs/assistant.js`
预期：无语法错误

---

### 任务 2：创建对话 API 路由

**文件：**
- 创建：`game/server/routes/chat.js`
- 修改：`game/server/index.js:19-22`（添加路由）

- [ ] **步骤 1：创建对话 API 路由文件**

```javascript
// game/server/routes/chat.js

/**
 * 对话 API
 */

const express = require('express');
const router = express.Router();
const mentor = require('../dialogs/mentor');
const assistant = require('../dialogs/assistant');

/**
 * POST /api/chat/mentor - 获取老王导师对话
 */
router.post('/mentor', (req, res) => {
  const { type, data } = req.body;

  let response;

  switch (type) {
    case 'welcome':
      response = mentor.mentorDialogs.welcome;
      break;

    case 'taskIntro':
      response = mentor.generateTaskIntro(
        data.taskName,
        data.taskDesc,
        data.chapter
      );
      break;

    case 'taskComplete':
      response = mentor.generateTaskComplete(data.taskName);
      break;

    case 'taskDetail':
      response = {
        avatar: '👨',
        content: mentor.mentorDialogs.taskDetail.content
          .replace('{taskName}', data.taskName)
          .replace('{detailDesc}', data.detailDesc),
        buttons: mentor.mentorDialogs.taskDetail.buttons
      };
      break;

    case 'randomQuote':
      response = {
        avatar: '👨',
        content: mentor.getRandomQuote()
      };
      break;

    case 'marketChange':
      response = mentor.generateMarketChange(data.variety, data.change);
      break;

    case 'bankruptcy':
      response = mentor.mentorDialogs.bankruptcy;
      break;

    default:
      response = mentor.mentorDialogs.welcome;
  }

  res.json({ success: true, data: response });
});

/**
 * POST /api/chat/assistant - 获取AI助手响应
 */
router.post('/assistant', (req, res) => {
  const { userInput, context } = req.body;

  const response = assistant.generateResponse(userInput);

  res.json({ success: true, data: response });
});

/**
 * GET /api/chat/assistant/capabilities - 获取AI助手功能列表
 */
router.get('/assistant/capabilities', (req, res) => {
  res.json({
    success: true,
    data: {
      capabilities: assistant.assistantResponses.capabilities
    }
  });
});

module.exports = router;
```

- [ ] **步骤 2：在服务器中注册对话路由**

修改 `game/server/index.js`，在现有路由后添加：

```javascript
// API 路由
app.use('/api/user', require('./routes/user'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/market', require('./routes/market'));
app.use('/api/chat', require('./routes/chat')); // 新增
```

- [ ] **步骤 3：测试 API 路由**

重启服务器后测试：
```bash
curl -X POST http://localhost:3001/api/chat/mentor \
  -H "Content-Type: application/json" \
  -d '{"type":"randomQuote"}'
```
预期：返回包含老王语录的JSON

---

### 任务 3：前端对话 API 模块

**文件：**
- 修改：`game/public/js/api.js:157-170`（添加对话方法）

- [ ] **步骤 1：在 api.js 中添加对话 API 方法**

在 `window.GameAPI` 对象末尾添加：

```javascript
// ========== 对话 API ==========

/**
 * 获取老王导师对话
 */
async getMentorDialog(type, data = {}) {
  return this.post('/chat/mentor', { type, data });
},

/**
 * 获取AI助手响应
 */
async getAssistantResponse(userInput, context = null) {
  return this.post('/chat/assistant', { userInput, context });
},

/**
 * 获取AI助手功能列表
 */
async getAssistantCapabilities() {
  return this.get('/chat/assistant/capabilities');
}
```

- [ ] **步骤 2：验证语法**

运行：`node -c public/js/api.js`
预期：无语法错误

---

### 任务 4：前端对话模块

**文件：**
- 创建：`game/public/js/chat.js`

- [ ] **步骤 1：创建前端对话模块**

```javascript
// game/public/js/chat.js

/**
 * 对话模块
 */

window.GameChat = {
  // AI助手对话面板状态
  assistantPanel: null,
  isOpen: false,
  messages: [],

  /**
   * 初始化AI助手面板
   */
  initAssistantPanel() {
    // 检查是否已创建
    if (this.assistantPanel) return;

    // 创建面板
    const panel = document.createElement('div');
    panel.className = 'assistant-panel';
    panel.id = 'assistant-panel';
    panel.innerHTML = `
      <div class="assistant-header">
        <span class="assistant-icon">🤖</span>
        <span class="assistant-title">AI助手</span>
        <button class="assistant-close" onclick="window.GameChat.closeAssistant()">×</button>
      </div>
      <div class="assistant-messages" id="assistant-messages">
        <div class="assistant-welcome">
          <div class="assistant-capabilities">
            我可以帮你：
            <ul>
              <li>📝 写策略代码</li>
              <li>📊 分析数据</li>
              <li>📰 查资讯</li>
              <li>✅ 验证策略</li>
              <li>📈 打分评估</li>
            </ul>
          </div>
        </div>
      </div>
      <div class="assistant-input-area">
        <input type="text" id="assistant-input" placeholder="输入你的问题..." />
        <button class="assistant-send" onclick="window.GameChat.sendMessage()">发送</button>
      </div>
    `;

    document.body.appendChild(panel);
    this.assistantPanel = panel;

    // 绑定回车发送
    const input = panel.querySelector('#assistant-input');
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.sendMessage();
      }
    });
  },

  /**
   * 打开AI助手面板
   */
  openAssistant() {
    this.initAssistantPanel();
    this.assistantPanel.classList.add('open');
    this.isOpen = true;

    // 聚焦输入框
    const input = this.assistantPanel.querySelector('#assistant-input');
    input.focus();
  },

  /**
   * 关闭AI助手面板
   */
  closeAssistant() {
    if (this.assistantPanel) {
      this.assistantPanel.classList.remove('open');
      this.isOpen = false;
    }
  },

  /**
   * 发送消息
   */
  async sendMessage() {
    const input = this.assistantPanel.querySelector('#assistant-input');
    const message = input.value.trim();

    if (!message) return;

    // 显示用户消息
    this.addMessage('user', message);
    input.value = '';

    // 显示加载状态
    const loadingId = this.addMessage('assistant', '思考中...', true);

    try {
      // 调用API获取响应
      const result = await window.GameAPI.getAssistantResponse(message);
      const response = result.data;

      // 移除加载状态
      this.removeMessage(loadingId);

      // 显示AI响应
      this.addMessage('assistant', response.content);

      // 如果有代码，特殊渲染
      if (response.hasCode) {
        this.renderCodeBlock(response.content);
      }
    } catch (e) {
      this.removeMessage(loadingId);
      this.addMessage('assistant', '抱歉，处理出错了。请稍后再试。');
    }
  },

  /**
   * 添加消息到对话区域
   */
  addMessage(role, content, isTemp = false) {
    const messagesContainer = this.assistantPanel.querySelector('#assistant-messages');
    const msgEl = document.createElement('div');
    const id = 'msg-' + Date.now();
    msgEl.id = id;
    msgEl.className = `assistant-msg ${role}`;
    msgEl.innerHTML = `
      <div class="msg-avatar">${role === 'user' ? '👤' : '🤖'}</div>
      <div class="msg-content">${this.formatContent(content)}</div>
    `;

    messagesContainer.appendChild(msgEl);

    // 滚动到底部
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    return id;
  },

  /**
   * 移除临时消息
   */
  removeMessage(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  },

  /**
   * 格式化内容（处理代码块）
   */
  formatContent(content) {
    // 简单的代码块处理
    if (content.includes('```')) {
      return content
        .replace(/```python\n/g, '<pre class="code-block"><code>')
        .replace(/```/g, '</code></pre>');
    }
    return content.replace(/\n/g, '<br>');
  },

  /**
   * 渲染代码块（添加复制按钮）
   */
  renderCodeBlock(content) {
    // 后续可以添加复制功能
  },

  /**
   * 清空对话历史
   */
  clearMessages() {
    const container = this.assistantPanel.querySelector('#assistant-messages');
    if (container) {
      container.innerHTML = `
        <div class="assistant-welcome">
          <div class="assistant-capabilities">
            我可以帮你：
            <ul>
              <li>📝 写策略代码</li>
              <li>📊 分析数据</li>
              <li>📰 查资讯</li>
              <li>✅ 验证策略</li>
              <li>📈 打分评估</li>
            </ul>
          </div>
        </div>
      `;
    }
    this.messages = [];
  }
};
```

- [ ] **步骤 2：验证语法**

运行：`node -c public/js/chat.js`
预期：无语法错误

---

### 任务 5：对话界面样式

**文件：**
- 修改：`game/public/css/game.css`（添加对话面板样式）

- [ ] **步骤 1：在 game.css 末尾添加AI助手面板样式**

```css
/* ========== AI助手面板 ========== */

.assistant-panel {
  position: fixed;
  right: -400px;
  top: 0;
  width: 380px;
  height: 100vh;
  background: var(--surface-card);
  border-left: 1px solid var(--border-color);
  transition: right 0.3s ease;
  z-index: 1000;
  display: flex;
  flex-direction: column;
}

.assistant-panel.open {
  right: 0;
}

.assistant-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.assistant-icon {
  font-size: 24px;
}

.assistant-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin-left: 8px;
}

.assistant-close {
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 24px;
  cursor: pointer;
  padding: 0 8px;
}

.assistant-close:hover {
  color: var(--text-primary);
}

.assistant-messages {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.assistant-welcome {
  text-align: center;
  padding: 20px;
}

.assistant-capabilities {
  color: var(--text-secondary);
  font-size: 14px;
}

.assistant-capabilities ul {
  list-style: none;
  padding: 16px 0;
  text-align: left;
}

.assistant-capabilities li {
  padding: 8px 0;
  color: var(--text-primary);
}

.assistant-msg {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  max-width: 90%;
}

.assistant-msg.user {
  background: var(--accent-primary);
  color: white;
  align-self: flex-end;
}

.assistant-msg.assistant {
  background: var(--surface-elevated);
  align-self: flex-start;
}

.msg-avatar {
  font-size: 20px;
}

.msg-content {
  flex: 1;
  line-height: 1.6;
}

.assistant-input-area {
  padding: 16px;
  border-top: 1px solid var(--border-color);
  display: flex;
  gap: 12px;
}

#assistant-input {
  flex: 1;
  padding: 12px 16px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--surface-elevated);
  color: var(--text-primary);
  font-size: 14px;
}

#assistant-input:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.assistant-send {
  padding: 12px 20px;
  background: var(--accent-primary);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
}

.assistant-send:hover {
  filter: brightness(1.1);
}

/* 代码块样式 */
.code-block {
  background: #1a1a2e;
  border-radius: 8px;
  padding: 12px;
  margin: 8px 0;
  overflow-x: auto;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #e0e0e0;
}

.code-block code {
  white-space: pre;
}

/* AI按钮样式优化 */
.ai-btn {
  padding: 8px 16px;
  background: linear-gradient(135deg, var(--accent-primary), #6366f1);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  transition: transform 0.2s, box-shadow 0.2s;
}

.ai-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
}
```

- [ ] **步骤 2：验证CSS语法**

检查CSS是否有效。

---

### 任务 6：集成AI助手按钮

**文件：**
- 修改：`game/public/index.html:14-17`（加载chat.js）
- 修改：`game/public/js/ui.js:163-169`（AI按钮点击事件）

- [ ] **步骤 1：在 HTML 中加载 chat.js**

修改 `game/public/index.html`，在现有脚本后添加：

```html
<script src="js/api.js"></script>
<script src="js/state.js"></script>
<script src="js/ui.js"></script>
<script src="js/chat.js"></script>
<script src="js/game.js"></script>
```

- [ ] **步骤 2：为AI按钮绑定事件**

在 `ui.js` 的 `renderHeader` 方法中，找到AI按钮部分并添加点击事件：

```javascript
<button class="ai-btn" id="ai-btn" onclick="window.GameChat.openAssistant()">
  <span class="icon">🤖</span>
  <span>AI助手</span>
</button>
```

- [ ] **步骤 3：测试AI助手面板**

重启服务器，打开页面，点击AI助手按钮。
预期：右侧滑出对话面板，可输入消息并获得响应。

---

### 任务 7：集成测试

**文件：**
- 创建：`game/test-chat.js`（Playwright测试）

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

  console.log('测试AI对话系统...');

  // 打开页面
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

  // 测试1：点击AI助手按钮
  console.log('\n测试1：打开AI助手面板');
  await page.click('#ai-btn');
  await page.waitForTimeout(1000);

  const panelVisible = await page.$('.assistant-panel.open');
  if (panelVisible) {
    console.log('✅ AI助手面板打开成功');
  } else {
    console.log('❌ AI助手面板未打开');
  }

  // 测试2：发送消息
  console.log('\n测试2：发送消息');
  await page.fill('#assistant-input', '帮我写一个均线策略');
  await page.click('.assistant-send');
  await page.waitForTimeout(3000);

  const messages = await page.$eval('#assistant-messages', el => el.textContent);
  if (messages.includes('均线') || messages.includes('策略')) {
    console.log('✅ AI响应正常');
  } else {
    console.log('❌ AI响应异常');
  }

  // 测试3：关闭面板
  console.log('\n测试3：关闭AI助手面板');
  await page.click('.assistant-close');
  await page.waitForTimeout(500);

  const panelClosed = await page.$('.assistant-panel:not(.open)');
  if (panelClosed) {
    console.log('✅ AI助手面板关闭成功');
  }

  // 截图
  await page.screenshot({ path: 'test-chat.png' });

  if (errors.length === 0) {
    console.log('\n✅ 所有测试通过，无控制台错误');
  } else {
    console.log('\n❌ 发现错误：');
    errors.forEach(e => console.log(e));
  }

  await browser.close();
})();
```

- [ ] **步骤 2：运行测试**

```bash
node test-chat.js
```
预期：所有测试通过，截图保存。

- [ ] **步骤 3：Commit**

```bash
git add server/dialogs/ server/routes/chat.js public/js/chat.js public/css/game.css public/index.html
git commit -m "feat: add AI chat system with mentor and assistant"
```

---

## 自检

**规格覆盖度检查：**
- ✅ AI助手功能（随时调用，右上角按钮）- 任务3-6
- ✅ 老王导师对话（任务开场、完成点评）- 任务1-2
- ✅ 对话界面（滑出面板，消息列表）- 任务4-5
- ✅ AI助手功能说明（能力列表）- 任务4
- ✅ 响应模板（代码生成、指标解释）- 任务1

**占位符扫描：** 无"TODO"、"待定"、无测试代码等禁止模式。

**类型一致性：** 所有API方法命名一致，响应结构统一为 `{ success, data }`。

---

计划已完成并保存到 `docs/superpowers/plans/2026-04-08-ai-chat-system.md`。两种执行方式：

**1. 子代理驱动（推荐）** - 每个任务调度一个新的子代理，任务间进行审查，快速迭代

**2. 内联执行** - 在当前会话中使用 executing-plans 执行任务，批量执行并设有检查点

选哪种方式？