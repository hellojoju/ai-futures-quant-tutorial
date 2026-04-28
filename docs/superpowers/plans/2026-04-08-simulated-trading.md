# 模拟交易功能 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 executing-plans 逐任务实现此计划。

**目标：** 实现模拟交易功能，用户可使用虚拟资金买卖品种，系统记录交易和持仓，计算盈亏。

**架构：** 新增交易API处理买卖操作，前端提供交易界面，数据持久化到用户JSON文件。

**技术栈：** Node.js + Express，前端JavaScript，JSON文件存储

---

## 文件结构

```
game/
├── server/
│   └── routes/
│       └── trading.js       # 新增：交易 API
├── public/
│   └── js/
│       └── ui.js            # 修改：添加交易界面
│       └── trading.js       # 新增：交易模块
```

---

### 任务 1：创建交易 API

**文件：**
- 创建：`game/server/routes/trading.js`

- [ ] **步骤 1：创建交易 API**

```javascript
// game/server/routes/trading.js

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

// 模拟价格
const PRICES = {
  RB: 3800, I: 850, HC: 3900, J: 2400, JM: 1500,
  CU: 72000, AL: 19000, AU: 480, ZN: 23000,
  PB: 16500, NI: 140000, SN: 220000
};

function getCurrentPrice(code) {
  const base = PRICES[code] || 1000;
  // 模拟价格波动
  return base * (1 + (Math.random() - 0.5) * 0.02);
}

/**
 * GET /api/trading/positions - 获取持仓
 */
router.get('/positions', (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const positions = userData.positions || [];
  res.json({ success: true, data: positions });
});

/**
 * POST /api/trading/buy - 买入
 */
router.post('/buy', (req, res) => {
  const { code, volume, price } = req.body;
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const executePrice = price || getCurrentPrice(code);
  const cost = executePrice * volume;

  if (userData.resources.virtualMoney < cost) {
    return res.status(400).json({ error: '资金不足' });
  }

  // 扣除资金
  userData.resources.virtualMoney -= cost;

  // 添加持仓
  if (!userData.positions) userData.positions = [];
  const existingPos = userData.positions.find(p => p.code === code);
  if (existingPos) {
    // 平均成本
    const totalCost = existingPos.avgPrice * existingPos.volume + cost;
    existingPos.volume += volume;
    existingPos.avgPrice = totalCost / existingPos.volume;
  } else {
    userData.positions.push({
      code,
      volume,
      avgPrice: executePrice,
      openTime: Date.now()
    });
  }

  // 记录交易
  if (!userData.records.trades) userData.records.trades = [];
  userData.records.trades.push({
    type: 'buy',
    code,
    volume,
    price: executePrice,
    time: Date.now()
  });

  writeUserData(userId, userData);

  res.json({
    success: true,
    data: {
      position: userData.positions.find(p => p.code === code),
      balance: userData.resources.virtualMoney
    }
  });
});

/**
 * POST /api/trading/sell - 卖出
 */
router.post('/sell', (req, res) => {
  const { code, volume, price } = req.body;
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userData = readUserData(userId);
  if (!userData) {
    return res.status(404).json({ error: '用户不存在' });
  }

  const positions = userData.positions || [];
  const posIndex = positions.findIndex(p => p.code === code);

  if (posIndex === -1) {
    return res.status(400).json({ error: '没有该品种持仓' });
  }

  const position = positions[posIndex];
  if (position.volume < volume) {
    return res.status(400).json({ error: '持仓数量不足' });
  }

  const executePrice = price || getCurrentPrice(code);
  const revenue = executePrice * volume;
  const profit = (executePrice - position.avgPrice) * volume;

  // 增加资金
  userData.resources.virtualMoney += revenue;

  // 更新持仓
  position.volume -= volume;
  if (position.volume <= 0) {
    positions.splice(posIndex, 1);
  }

  // 记录交易
  userData.records.trades.push({
    type: 'sell',
    code,
    volume,
    price: executePrice,
    profit,
    time: Date.now()
  });

  // 检查破产
  if (userData.resources.virtualMoney <= 0 && positions.length === 0) {
    userData.records.bankruptcies = (userData.records.bankruptcies || 0) + 1;
    userData.resources.virtualMoney = 5000; // 救济金
  }

  writeUserData(userId, userData);

  res.json({
    success: true,
    data: {
      revenue,
      profit,
      balance: userData.resources.virtualMoney,
      isProfit: profit > 0
    }
  });
});

/**
 * GET /api/trading/price/:code - 获取品种当前价格
 */
router.get('/price/:code', (req, res) => {
  const code = req.params.code;
  const price = getCurrentPrice(code);

  res.json({
    success: true,
    data: { code, price }
  });
});

module.exports = router;
```

- [ ] **步骤 2：注册路由**

修改 `server/index.js`：
```javascript
app.use('/api/trading', require('./routes/trading'));
```

---

### 任务 2：前端交易模块

**文件：**
- 创建：`game/public/js/trading.js`

- [ ] **步骤 1：创建交易模块**

```javascript
// game/public/js/trading.js

window.GameTrading = {
  // 买入
  async buy(code, volume, price = null) {
    const result = await window.GameAPI.post('/trading/buy', { code, volume, price });
    if (result.success) {
      await window.GameState.init();
      return result.data;
    }
    throw new Error(result.error || '买入失败');
  },

  // 卖出
  async sell(code, volume, price = null) {
    const result = await window.GameAPI.post('/trading/sell', { code, volume, price });
    if (result.success) {
      await window.GameState.init();
      return result.data;
    }
    throw new Error(result.error || '卖出失败');
  },

  // 获取持仓
  async getPositions() {
    const result = await window.GameAPI.get('/trading/positions');
    return result.data || [];
  },

  // 获取价格
  async getPrice(code) {
    const result = await window.GameAPI.get(`/trading/price/${code}`);
    return result.data.price;
  }
};
```

---

### 任务 3：交易界面

**文件：**
- 修改：`game/public/js/ui.js`
- 修改：`game/public/css/game.css`

- [ ] **步骤 1：添加交易界面方法**

```javascript
// 在 ui.js 中添加
async renderTradingPanel(container) {
  const state = window.GameState.get();
  const positions = await window.GameTrading.getPositions();

  const panel = document.createElement('div');
  panel.className = 'trading-panel';
  panel.innerHTML = `
    <div class="trading-header">
      <h3>📈 模拟交易</h3>
      <div class="balance">可用资金: ¥${(state.resources.virtualMoney || 0).toLocaleString()}</div>
    </div>
    <div class="trading-tabs">
      <button class="tab active" data-tab="positions">持仓</button>
      <button class="tab" data-tab="trade">交易</button>
      <button class="tab" data-tab="history">历史</button>
    </div>
    <div class="trading-content" id="trading-content"></div>
  `;

  container.appendChild(panel);

  // 绑定tab切换
  panel.querySelectorAll('.tab').forEach(tab => {
    tab.onclick = () => {
      panel.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      this.showTradingTab(tab.dataset.tab);
    };
  });

  this.showTradingTab('positions');
}

showTradingTab(tab) {
  const content = document.getElementById('trading-content');
  if (!content) return;

  switch (tab) {
    case 'positions':
      this.renderPositionsTab(content);
      break;
    case 'trade':
      this.renderTradeTab(content);
      break;
    case 'history':
      this.renderHistoryTab(content);
      break;
  }
}

async renderPositionsTab(container) {
  const positions = await window.GameTrading.getPositions();

  if (positions.length === 0) {
    container.innerHTML = '<div class="empty-message">暂无持仓</div>';
    return;
  }

  container.innerHTML = positions.map(pos => `
    <div class="position-item" data-code="${pos.code}">
      <div class="pos-code">${pos.code}</div>
      <div class="pos-info">
        <div>持仓: ${pos.volume}手</div>
        <div>成本: ¥${pos.avgPrice.toFixed(2)}</div>
      </div>
      <button class="sell-btn" onclick="window.GameUI.sellPosition('${pos.code}')">卖出</button>
    </div>
  `).join('');
}

renderTradeTab(container) {
  container.innerHTML = `
    <div class="trade-form">
      <div class="form-group">
        <label>品种</label>
        <select id="trade-code">
          <option value="RB">螺纹钢 RB</option>
          <option value="I">铁矿石 I</option>
          <option value="HC">热卷 HC</option>
          <option value="CU">铜 CU</option>
          <option value="AU">黄金 AU</option>
          <option value="AL">铝 AL</option>
        </select>
      </div>
      <div class="form-group">
        <label>数量(手)</label>
        <input type="number" id="trade-volume" min="1" value="1" />
      </div>
      <div class="form-group">
        <label>价格(市价)</label>
        <div id="current-price">加载中...</div>
      </div>
      <div class="form-actions">
        <button class="buy-btn" onclick="window.GameUI.executeBuy()">买入</button>
      </div>
    </div>
  `;

  // 加载当前价格
  this.updatePrice();
}

async updatePrice() {
  const code = document.getElementById('trade-code')?.value;
  if (!code) return;

  try {
    const price = await window.GameTrading.getPrice(code);
    const priceEl = document.getElementById('current-price');
    if (priceEl) priceEl.textContent = `¥${price.toFixed(2)}`;
  } catch (e) {
    console.error('获取价格失败', e);
  }
}

async executeBuy() {
  const code = document.getElementById('trade-code').value;
  const volume = parseInt(document.getElementById('trade-volume').value) || 1;

  try {
    const result = await window.GameTrading.buy(code, volume);
    alert(`买入成功！\n成本: ¥${result.position.avgPrice.toFixed(2)}\n持仓: ${result.position.volume}手`);
    window.Game.renderContent();
  } catch (e) {
    alert(e.message);
  }
}

async sellPosition(code) {
  const state = window.GameState.get();
  const position = (state.positions || []).find(p => p.code === code);

  if (!position) return;

  if (!confirm(`确定卖出 ${position.volume} 手 ${code}？`)) return;

  try {
    const result = await window.GameTrading.sell(code, position.volume);
    alert(`卖出成功！\n盈亏: ${result.isProfit ? '+' : ''}¥${result.profit.toFixed(2)}`);
    window.Game.renderContent();
  } catch (e) {
    alert(e.message);
  }
}

renderHistoryTab(container) {
  const state = window.GameState.get();
  const trades = state.records?.trades || [];

  if (trades.length === 0) {
    container.innerHTML = '<div class="empty-message">暂无交易记录</div>';
    return;
  }

  container.innerHTML = trades.slice(-20).reverse().map(trade => `
    <div class="trade-history-item ${trade.type}">
      <div class="trade-type">${trade.type === 'buy' ? '买入' : '卖出'}</div>
      <div class="trade-detail">
        ${trade.code} ${trade.volume}手 @ ¥${trade.price.toFixed(2)}
        ${trade.profit !== undefined ? `<span class="${trade.profit >= 0 ? 'profit' : 'loss'}">${trade.profit >= 0 ? '+' : ''}${trade.profit.toFixed(2)}</span>` : ''}
      </div>
      <div class="trade-time">${new Date(trade.time).toLocaleString()}</div>
    </div>
  `).join('');
}
```

- [ ] **步骤 2：添加交易样式**

```css
/* 交易面板 */
.trading-panel {
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  padding: 20px;
}

.trading-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.trading-header h3 {
  margin: 0;
}

.balance {
  color: var(--accent-gold);
  font-weight: 600;
}

.trading-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.trading-tabs .tab {
  padding: 8px 16px;
  background: var(--bg-elevated);
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  color: var(--text-secondary);
}

.trading-tabs .tab.active {
  background: var(--accent-primary);
  color: white;
}

.position-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  margin-bottom: 8px;
}

.pos-code {
  font-weight: 700;
  color: var(--accent-gold);
  min-width: 60px;
}

.pos-info {
  flex: 1;
  font-size: 13px;
}

.sell-btn, .buy-btn {
  padding: 8px 16px;
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-weight: 600;
}

.sell-btn {
  background: var(--accent-danger);
  color: white;
}

.buy-btn {
  background: var(--accent-primary);
  color: white;
}

.trade-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 13px;
  color: var(--text-secondary);
}

.form-group select, .form-group input {
  padding: 12px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
}

.empty-message {
  text-align: center;
  padding: 40px;
  color: var(--text-muted);
}

.trade-history-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--border-color);
  font-size: 13px;
}

.trade-history-item.buy .trade-type {
  color: var(--accent-primary);
}

.trade-history-item.sell .trade-type {
  color: var(--accent-danger);
}

.profit { color: #22c55e; }
.loss { color: var(--accent-danger); }
```

---

### 任务 4：集成测试

- [ ] **步骤 1：创建测试脚本**

运行：`node test-trading.js`

- [ ] **步骤 2：Commit**

```bash
git add server/routes/trading.js public/js/trading.js public/js/ui.js public/css/game.css
git commit -m "feat: add simulated trading functionality"
```

---

## 自检

**规格覆盖度：**
- ✅ 虚拟资金交易 - 任务1
- ✅ 持仓管理 - 任务1
- ✅ 交易记录 - 任务1
- ✅ 盈亏计算 - 任务1
- ✅ 交易界面 - 任务3