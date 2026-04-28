# 策略代码编辑器 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 executing-plans 逐任务实现此计划。

**目标：** 实现策略代码编辑器，用户可编写/保存策略代码，AI助手可协助生成，提供预设模板。

**架构：** 新增策略API处理策略保存，前端提供代码编辑界面，代码存储到用户JSON文件。

**技术栈：** Node.js + Express，前端JavaScript，简单语法高亮

---

## 文件结构

```
game/
├── server/
│   └── routes/
│       └── strategies.js    # 新增：策略 API
├── public/
│   └── js/
│       └── ui.js            # 修改：添加编辑器界面
```

---

### 任务 1：创建策略 API

**文件：**
- 创建：`game/server/routes/strategies.js`

- [ ] **步骤 1：创建策略 API**

```javascript
// game/server/routes/strategies.js

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data/users');

function readUserData(userId) {
  const filePath = path.join(DATA_DIR, `${userId}.json`);
  if (fs.existsSync(filePath)) {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  }
  return null;
}

function writeUserData(userId, data) {
  const filePath = path.join(DATA_DIR, `${userId}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// 预设策略模板
const STRATEGY_TEMPLATES = {
  ma_breakout: {
    name: '均线突破策略',
    description: '短期均线上穿长期均线买入，下穿卖出',
    code: `# 均线突破策略
def ma_breakout(data, short_window=5, long_window=20):
    """
    均线突破策略
    短期均线上穿长期均线 -> 买入信号
    短期均线下穿长期均线 -> 卖出信号
    """
    data['short_ma'] = data['close'].rolling(short_window).mean()
    data['long_ma'] = data['close'].rolling(long_window).mean()

    # 生成信号
    data['signal'] = 0
    data.loc[data['short_ma'] > data['long_ma'], 'signal'] = 1
    data.loc[data['short_ma'] < data['long_ma'], 'signal'] = -1

    return data

# 回测参数
params = {
    'short_window': 5,
    'long_window': 20
}
`
  },
  bollinger: {
    name: '布林带策略',
    description: '价格触及下轨买入，触及上轨卖出',
    code: `# 布林带策略
def bollinger_strategy(data, window=20, num_std=2):
    """
    布林带策略
    价格跌破下轨 -> 买入信号
    价格突破上轨 -> 卖出信号
    """
    data['ma'] = data['close'].rolling(window).mean()
    data['std'] = data['close'].rolling(window).std()
    data['upper'] = data['ma'] + num_std * data['std']
    data['lower'] = data['ma'] - num_std * data['std']

    # 生成信号
    data['signal'] = 0
    data.loc[data['close'] < data['lower'], 'signal'] = 1
    data.loc[data['close'] > data['upper'], 'signal'] = -1

    return data

# 回测参数
params = {
    'window': 20,
    'num_std': 2
}
`
  },
  rsi: {
    name: 'RSI策略',
    description: 'RSI超卖买入，超买卖出',
    code: `# RSI策略
def rsi_strategy(data, period=14, oversold=30, overbought=70):
    """
    RSI策略
    RSI < oversold -> 超卖 -> 买入信号
    RSI > overbought -> 超买 -> 卖出信号
    """
    delta = data['close'].diff()
    gain = delta.where(delta > 0, 0).rolling(period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(period).mean()

    rs = gain / loss
    data['rsi'] = 100 - (100 / (1 + rs))

    # 生成信号
    data['signal'] = 0
    data.loc[data['rsi'] < oversold, 'signal'] = 1
    data.loc[data['rsi'] > overbought, 'signal'] = -1

    return data

# 回测参数
params = {
    'period': 14,
    'oversold': 30,
    'overbought': 70
}
`
  }
};

/**
 * GET /api/strategies/templates - 获取策略模板
 */
router.get('/templates', (req, res) => {
  res.json({
    success: true,
    data: STRATEGY_TEMPLATES
  });
});

/**
 * GET /api/strategies - 获取用户策略列表
 */
router.get('/', (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const strategies = userData.strategies || [];
  res.json({ success: true, data: strategies });
});

/**
 * POST /api/strategies - 保存策略
 */
router.post('/', (req, res) => {
  const { name, code, description } = req.body;
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  if (!userData.strategies) userData.strategies = [];

  const strategy = {
    id: 'strategy-' + Date.now(),
    name,
    code,
    description,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  userData.strategies.push(strategy);
  writeUserData(userId, userData);

  res.json({ success: true, data: strategy });
});

/**
 * PUT /api/strategies/:id - 更新策略
 */
router.put('/:id', (req, res) => {
  const { name, code, description } = req.body;
  const strategyId = req.params.id;
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const strategies = userData.strategies || [];
  const index = strategies.findIndex(s => s.id === strategyId);

  if (index === -1) {
    return res.status(404).json({ error: '策略不存在' });
  }

  strategies[index] = {
    ...strategies[index],
    name: name || strategies[index].name,
    code: code || strategies[index].code,
    description: description || strategies[index].description,
    updatedAt: Date.now()
  };

  writeUserData(userId, userData);

  res.json({ success: true, data: strategies[index] });
});

/**
 * DELETE /api/strategies/:id - 删除策略
 */
router.delete('/:id', (req, res) => {
  const strategyId = req.params.id;
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const strategies = userData.strategies || [];
  const index = strategies.findIndex(s => s.id === strategyId);

  if (index === -1) {
    return res.status(404).json({ error: '策略不存在' });
  }

  strategies.splice(index, 1);
  writeUserData(userId, userData);

  res.json({ success: true });
});

module.exports = router;
```

- [ ] **步骤 2：注册路由**

```javascript
app.use('/api/strategies', require('./routes/strategies'));
```

---

### 任务 2：前端策略编辑器界面

**文件：**
- 修改：`game/public/js/ui.js`
- 修改：`game/public/css/game.css`

- [ ] **步骤 1：添加策略编辑器界面方法**

```javascript
// 在 ui.js 中添加

renderStrategiesPage(container) {
  const main = document.createElement('div');
  main.innerHTML = `
    <div class="strategies-page">
      <div class="strategies-header">
        <h3>📝 策略编辑器</h3>
        <div class="strategies-actions">
          <button class="btn-secondary" onclick="window.GameUI.showTemplates()">📋 模板</button>
          <button class="btn-primary" onclick="window.GameUI.newStrategy()">➕ 新建策略</button>
        </div>
      </div>
      <div class="strategies-content" id="strategies-content"></div>
    </div>
  `;
  container.appendChild(main);
  this.loadStrategiesList();
}

async loadStrategiesList() {
  const content = document.getElementById('strategies-content');
  if (!content) return;

  content.innerHTML = '<div class="loading">加载中...</div>';

  try {
    const state = window.GameState.get();
    const strategies = state.strategies || [];

    if (strategies.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📝</div>
          <div class="empty-text">还没有策略</div>
          <div class="empty-hint">点击"新建策略"开始编写，或使用模板快速开始</div>
        </div>
      `;
      return;
    }

    content.innerHTML = `
      <div class="strategies-list">
        ${strategies.map(s => `
          <div class="strategy-item" onclick="window.GameUI.editStrategy('${s.id}')">
            <div class="strategy-name">${s.name}</div>
            <div class="strategy-desc">${s.description || '无描述'}</div>
            <div class="strategy-meta">
              <span>创建于 ${new Date(s.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (e) {
    content.innerHTML = `<div class="error">加载失败: ${e.message}</div>`;
  }
}

async showTemplates() {
  try {
    const response = await fetch('http://localhost:3001/api/strategies/templates');
    const result = await response.json();
    const templates = result.data;

    const templateList = Object.entries(templates).map(([key, t]) => `
      <div class="template-item" onclick="window.GameUI.useTemplate('${key}')">
        <div class="template-name">${t.name}</div>
        <div class="template-desc">${t.description}</div>
      </div>
    `).join('');

    const result2 = await this.showDialog({
      avatar: '🤖',
      content: '选择一个策略模板：\n\n' + templateList,
      buttons: [{ text: '关闭', value: 'close' }]
    });
  } catch (e) {
    alert('加载模板失败');
  }
}

async useTemplate(templateKey) {
  const response = await fetch('http://localhost:3001/api/strategies/templates');
  const result = await response.json();
  const template = result.data[templateKey];

  if (template) {
    this.openEditor({
      name: template.name,
      code: template.code,
      description: template.description
    });
  }
}

newStrategy() {
  this.openEditor({
    name: '新策略',
    code: '# 在这里编写你的策略\n\ndef my_strategy(data):\n    """策略说明"""\n    pass\n',
    description: ''
  });
}

async editStrategy(strategyId) {
  const state = window.GameState.get();
  const strategy = (state.strategies || []).find(s => s.id === strategyId);

  if (strategy) {
    this.openEditor(strategy);
  }
}

openEditor(strategy) {
  const main = document.querySelector('.strategies-page');
  if (!main) return;

  main.innerHTML = `
    <div class="strategy-editor">
      <div class="editor-header">
        <input type="text" id="strategy-name" value="${strategy.name}" placeholder="策略名称" />
        <div class="editor-actions">
          <button class="btn-secondary" onclick="window.GameUI.saveStrategy('${strategy.id || ''}')">💾 保存</button>
          <button class="btn-secondary" onclick="window.GameUI.askAIForHelp()">🤖 AI协助</button>
          <button class="btn-secondary" onclick="window.GameUI.renderStrategiesPage(document.querySelector('#main-content'))">← 返回</button>
        </div>
      </div>
      <div class="editor-body">
        <textarea id="strategy-code" spellcheck="false">${strategy.code || ''}</textarea>
      </div>
      <div class="editor-footer">
        <input type="text" id="strategy-desc" value="${strategy.description || ''}" placeholder="策略描述（可选）" />
      </div>
    </div>
  `;
}

async saveStrategy(existingId) {
  const name = document.getElementById('strategy-name').value;
  const code = document.getElementById('strategy-code').value;
  const description = document.getElementById('strategy-desc').value;

  if (!name.trim()) {
    alert('请输入策略名称');
    return;
  }

  try {
    const userId = localStorage.getItem('quant_game_user_id');
    const url = existingId
      ? `http://localhost:3001/api/strategies/${existingId}`
      : 'http://localhost:3001/api/strategies';
    const method = existingId ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId
      },
      body: JSON.stringify({ name, code, description })
    });

    const result = await response.json();
    if (result.success) {
      alert('策略已保存！');
      await window.GameState.init();
    }
  } catch (e) {
    alert('保存失败: ' + e.message);
  }
}

async askAIForHelp() {
  const code = document.getElementById('strategy-code').value;

  // 打开AI助手面板
  window.GameChat.openAssistant();

  // 自动发送请求
  const input = document.getElementById('assistant-input');
  input.value = '帮我优化这个策略代码：\n\n' + code.substring(0, 200);
}
```

- [ ] **步骤 2：添加策略编辑器样式**

```css
/* 策略页面 */
.strategies-page {
  padding: 20px;
}

.strategies-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.strategies-actions {
  display: flex;
  gap: 12px;
}

.btn-primary, .btn-secondary {
  padding: 8px 16px;
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
}

.btn-primary {
  background: var(--accent-primary);
  color: white;
}

.btn-secondary {
  background: var(--bg-elevated);
  color: var(--text-secondary);
}

.strategies-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.strategy-item {
  background: var(--bg-card);
  border-radius: var(--radius-md);
  padding: 16px;
  cursor: pointer;
  transition: all var(--transition-fast);
  border: 1px solid transparent;
}

.strategy-item:hover {
  border-color: var(--accent-primary);
  transform: translateY(-2px);
}

.strategy-name {
  font-weight: 600;
  margin-bottom: 8px;
}

.strategy-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.strategy-meta {
  font-size: 12px;
  color: var(--text-muted);
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 18px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.empty-hint {
  font-size: 14px;
  color: var(--text-muted);
}

/* 策略编辑器 */
.strategy-editor {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 200px);
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.editor-header input {
  font-size: 18px;
  font-weight: 600;
  background: transparent;
  border: none;
  color: var(--text-primary);
  padding: 8px 0;
  flex: 1;
}

.editor-header input:focus {
  outline: none;
  border-bottom: 2px solid var(--accent-primary);
}

.editor-actions {
  display: flex;
  gap: 8px;
}

.editor-body {
  flex: 1;
  display: flex;
  flex-direction: column;
}

#strategy-code {
  flex: 1;
  background: #1a1a2e;
  color: #e0e0e0;
  border: none;
  border-radius: var(--radius-md);
  padding: 16px;
  font-family: 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.6;
  resize: none;
}

#strategy-code:focus {
  outline: none;
  box-shadow: 0 0 0 2px var(--accent-primary);
}

.editor-footer {
  margin-top: 12px;
}

#strategy-desc {
  width: 100%;
  padding: 12px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: 14px;
}

.template-item {
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  margin-bottom: 8px;
  cursor: pointer;
}

.template-item:hover {
  background: var(--bg-card);
}
```

---

### 任务 3：集成测试

- [ ] **步骤 1：验证语法并测试**

- [ ] **步骤 2：Commit**

```bash
git add server/routes/strategies.js public/js/ui.js public/css/game.css
git commit -m "feat: add strategy code editor"
```

---

## 自检

**规格覆盖度：**
- ✅ 策略代码编辑 - 任务2
- ✅ 策略保存/加载 - 任务1
- ✅ 预设模板 - 任务1
- ✅ AI协助入口 - 任务2