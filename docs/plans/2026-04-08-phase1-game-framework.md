# 量化交易养成游戏 - Phase 1: 游戏框架与基础界面

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 构建游戏的基础框架，包括独立页面、状态管理、数据持久化和主界面布局

**架构：** 纯前端单页应用，使用 localStorage 持久化用户数据，模块化 JS 组织代码

**技术栈：** HTML5 + CSS3 + Vanilla JavaScript + localStorage

---

## 文件结构

| 文件 | 职责 |
|------|------|
| `game/index.html` | 游戏入口页面，引入所有资源 |
| `game/js/state.js` | 全局状态管理（用户职位、技能、资源） |
| `game/js/storage.js` | localStorage 持久化封装 |
| `game/js/ui.js` | 界面组件渲染（卡片、对话框、面板） |
| `game/js/game.js` | 游戏初始化和主循环 |
| `game/css/game.css` | 游戏样式（布局、动画、主题） |

---

### 任务 1：数据持久化模块

**文件：**
- 创建：`game/js/storage.js`
- 测试：在浏览器中手动测试

- [x] **步骤 1：创建 storage.js 文件骨架**

创建文件 `game/js/storage.js`：

```javascript
/**
 * 数据持久化模块
 * 使用 localStorage 存储用户游戏数据
 */

const STORAGE_KEY = 'quant_game_data';

// 默认初始数据
const DEFAULT_DATA = {
  user: {
    name: '新人',
    position: 'apprentice', // apprentice, trader, strategist, leader, partner
    level: 1,
    experience: 0
  },
  resources: {
    virtualMoney: 10000,
    skillPoints: 0,
    strategyFragments: []
  },
  skills: {
    technical: [],
    fundamental: [],
    arbitrage: [],
    ml: []
  },
  tasks: {
    completed: [],
    current: null,
    available: []
  },
  records: {
    trades: [],
    bankruptcies: 0,
    createdAt: null,
    lastLoginAt: null
  },
  achievements: {
    titles: [],
    badges: []
  }
};

// 导出模块
window.GameStorage = {
  // 待实现
};
```

- [x] **步骤 2：实现数据加载函数**

在 `window.GameStorage` 对象中添加 `load()` 方法：

```javascript
window.GameStorage = {
  /**
   * 加载游戏数据，如不存在则初始化
   * @returns {Object} 游戏数据对象
   */
  load() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const data = JSON.parse(stored);
        // 合并默认值，确保新增字段存在
        return this.mergeWithDefaults(data);
      } catch (e) {
        console.error('数据解析失败，重新初始化');
        return this.init();
      }
    }
    return this.init();
  },

  /**
   * 合并存储数据与默认值
   * @param {Object} data 存储的数据
   * @returns {Object} 合合后的数据
   */
  mergeWithDefaults(data) {
    return {
      ...DEFAULT_DATA,
      ...data,
      user: { ...DEFAULT_DATA.user, ...data.user },
      resources: { ...DEFAULT_DATA.resources, ...data.resources },
      skills: { ...DEFAULT_DATA.skills, ...data.skills },
      tasks: { ...DEFAULT_DATA.tasks, ...data.tasks },
      records: { ...DEFAULT_DATA.records, ...data.records },
      achievements: { ...DEFAULT_DATA.achievements, ...data.achievements }
    };
  },

  /**
   * 初始化新游戏数据
   * @returns {Object} 初始化的数据
   */
  init() {
    const now = Date.now();
    const data = {
      ...DEFAULT_DATA,
      records: {
        ...DEFAULT_DATA.records,
        createdAt: now,
        lastLoginAt: now
      }
    };
    this.save(data);
    return data;
  }
};
```

- [x] **步骤 3：实现数据保存函数**

添加 `save()` 方法：

```javascript
/**
 * 保存游戏数据到 localStorage
 * @param {Object} data 游戏数据对象
 */
save(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('数据保存失败:', e);
    return false;
  }
},
```

- [x] **步骤 4：实现数据更新函数**

添加 `update()` 方法用于局部更新：

```javascript
/**
 * 更新部分游戏数据
 * @param {string} path 数据路径，如 'user.level' 或 'resources.virtualMoney'
 * @param {*} value 新值
 * @returns {Object} 更新后的完整数据
 */
update(path, value) {
  const data = this.load();
  const parts = path.split('.');
  let current = data;
  
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current[parts[i]]) {
      current[parts[i]] = {};
    }
    current = current[parts[i]];
  }
  
  current[parts[parts.length - 1]] = value;
  this.save(data);
  return data;
},
```

- [x] **步骤 5：实现记录追加函数**

添加 `appendRecord()` 方法用于追加交易记录等：

```javascript
/**
 * 向记录数组追加新项
 * @param {string} path 数组路径，如 'records.trades'
 * @param {Object} item 要追加的项
 * @returns {Object} 更新后的完整数据
 */
appendRecord(path, value) {
  const data = this.load();
  const parts = path.split('.');
  let current = data;
  
  for (let i = 0; i < parts.length - 1; i++) {
    current = current[parts[i]];
  }
  
  if (!Array.isArray(current[parts[parts.length - 1]])) {
    current[parts[parts.length - 1]] = [];
  }
  
  current[parts[parts.length - 1]].push({
    ...value,
    timestamp: Date.now()
  });
  
  this.save(data);
  return data;
},
```

- [x] **步骤 6：实现重置函数（保留学习资产）**

添加 `resetWithRelief()` 方法用于破产重置：

```javascript
/**
 * 破产重置：保留技能和代码，重置资金
 * @param {number} reliefAmount 救济金金额
 * @returns {Object} 重置后的数据
 */
resetWithRelief(reliefAmount) {
  const data = this.load();
  
  // 保留：技能、成就、已完成任务、策略代码
  // 重置：虚拟资金、当前任务进度
  data.resources.virtualMoney = reliefAmount;
  data.tasks.current = null;
  data.records.bankruptcies += 1;
  
  // 根据职位扣除经验值
  const expPenalty = this.getExpPenalty(data.user.position);
  data.user.experience = Math.max(0, data.user.experience - expPenalty);
  
  this.save(data);
  return data;
},

/**
 * 根据职位获取破产经验惩罚
 * @param {string} position 当前职位
 * @returns {number} 经验惩罚值
 */
getExpPenalty(position) {
  const penalties = {
    apprentice: 0,
    trader: 0,
    strategist: 50,
    leader: 100,
    partner: 150
  };
  return penalties[position] || 0;
},
```

- [x] **步骤 7：创建游戏目录和文件**

运行命令创建目录和文件：

```bash
mkdir -p /Users/jieson/Documents/ai-futures-quant-tutorial/game/js
mkdir -p /Users/jieson/Documents/ai-futures-quant-tutorial/game/css
touch /Users/jieson/Documents/ai-futures-quant-tutorial/game/js/storage.js
```

将步骤 1-6 的完整代码写入 `game/js/storage.js`。

- [x] **步骤 8：手动测试 storage 模块**

创建测试页面 `game/test-storage.html`：

```html
<!DOCTYPE html>
<html>
<head>
  <title>Storage Test</title>
</head>
<body>
  <h1>Storage 模块测试</h1>
  <pre id="output"></pre>
  <script src="js/storage.js"></script>
  <script>
    const output = document.getElementById('output');
    
    // 测试 1: 初始化
    localStorage.removeItem('quant_game_data');
    const data1 = GameStorage.load();
    output.textContent = '测试 1 - 初始化:\n' + JSON.stringify(data1, null, 2);
    
    // 测试 2: 更新
    const data2 = GameStorage.update('user.level', 5);
    output.textContent += '\n\n测试 2 - 更新等级:\n' + JSON.stringify(data2.user, null, 2);
    
    // 测试 3: 追加记录
    const data3 = GameStorage.appendRecord('records.trades', { type: 'buy', symbol: 'RB', amount: 100 });
    output.textContent += '\n\n测试 3 - 追加交易:\n' + JSON.stringify(data3.records.trades, null, 2);
    
    // 测试 4: 重新加载验证持久化
    const data4 = GameStorage.load();
    output.textContent += '\n\n测试 4 - 重新加载:\n' + JSON.stringify(data4.user.level, null, 2);
    
    console.log('所有测试完成');
  </script>
</body>
</html>
```

在浏览器中打开测试页面验证功能。

- [x] **步骤 9：Commit storage 模块**

```bash
git add game/js/storage.js game/test-storage.html
git commit -m "feat(game): add storage module for data persistence"
```

---

### 任务 2：状态管理模块

**文件：**
- 创建：`game/js/state.js`
- 依赖：`game/js/storage.js`

- [x] **步骤 1：创建 state.js 文件骨架**

创建文件 `game/js/state.js`：

```javascript
/**
 * 状态管理模块
 * 管理游戏全局状态，提供订阅机制
 */

window.GameState = {
  _data: null,
  _listeners: [],
  
  // 待实现
};
```

- [x] **步骤 2：实现初始化和获取函数**

```javascript
window.GameState = {
  _data: null,
  _listeners: [],
  
  /**
   * 初始化状态（从 storage 加载）
   */
  init() {
    this._data = window.GameStorage.load();
    this._notify('init');
  },
  
  /**
   * 获取当前状态
   * @returns {Object} 当前状态数据
   */
  get() {
    return this._data;
  },
  
  /**
   * 获取状态的特定部分
   * @param {string} path 数据路径
   * @returns {*} 该路径的值
   */
  getPath(path) {
    const parts = path.split('.');
    let current = this._data;
    for (const part of parts) {
      if (current == null) return undefined;
      current = current[part];
    }
    return current;
  }
};
```

- [x] **步骤 3：实现订阅机制**

```javascript
/**
 * 订阅状态变化
 * @param {Function} callback 回调函数，接收 (event, data)
 * @returns {Function} 取消订阅函数
 */
subscribe(callback) {
  this._listeners.push(callback);
  return () => {
    this._listeners = this._listeners.filter(l => l !== callback);
  };
},

/**
 * 通知所有订阅者
 * @param {string} event 事件名称
 * @param {*} eventData 事件数据
 */
_notify(event, eventData = null) {
  for (const listener of this._listeners) {
    listener(event, eventData, this._data);
  }
},
```

- [x] **步骤 4：实现状态更新函数**

```javascript
/**
 * 更新状态并持久化
 * @param {string} path 数据路径
 * @param {*} value 新值
 */
set(path, value) {
  this._data = window.GameStorage.update(path, value);
  this._notify(`update:${path}`, value);
},

/**
 * 批量更新状态
 * @param {Object} updates 路径-值映射
 */
setMultiple(updates) {
  for (const [path, value] of Object.entries(updates)) {
    this._data = window.GameStorage.update(path, value);
  }
  this._notify('update:batch', updates);
},

/**
 * 追加记录到数组
 * @param {string} path 数组路径
 * @param {Object} item 要追加的项
 */
append(path, item) {
  this._data = window.GameStorage.appendRecord(path, item);
  this._notify(`append:${path}`, item);
},
```

- [x] **步骤 5：实现职位相关状态函数**

```javascript
/**
 * 获取当前职位信息
 * @returns {Object} 职位信息 { name, level, displayName }
 */
getPosition() {
  const positions = {
    apprentice: { displayName: '学徒', levelRequired: 1 },
    trader: { displayName: '交易员', levelRequired: 2 },
    strategist: { displayName: '策略师', levelRequired: 3 },
    leader: { displayName: '团队负责人', levelRequired: 4 },
    partner: { displayName: '合伙人', levelRequired: 5 }
  };
  
  const current = this._data.user.position;
  return {
    name: current,
    ...positions[current]
  };
},

/**
 * 检查是否可以晋升
 * @returns {Object} { canPromote, reason, nextPosition }
 */
checkPromotion() {
  const promotionRules = {
    apprentice: { skills: 2, tasks: 6 },
    trader: { skills: 5,中级Skills: 3, tasks: 8 },
    strategist: { advancedSkills: 1,跨流派Skills: 1, tasks: 10 },
    leader: { twoAdvanced: 2, expertSkill: 1, tasks: 6 },
    partner: { allTasks: true }
  };
  
  // 实际检查逻辑在 Phase 3 实现
  return { canPromote: false, reason: '功能待实现', nextPosition: null };
},
```

- [x] **步骤 6：将完整代码写入 state.js**

合并步骤 1-5 的代码，写入 `game/js/state.js`。

- [x] **步骤 7：手动测试 state 模块**

更新测试页面添加 state 测试：

```html
<script src="js/storage.js"></script>
<script src="js/state.js"></script>
<script>
  // 测试 state 模块
  GameState.init();
  
  // 测试订阅
  const unsubscribe = GameState.subscribe((event, data, state) => {
    console.log('事件:', event, '数据:', data);
  });
  
  // 测试更新
  GameState.set('user.experience', 100);
  console.log('当前经验:', GameState.getPath('user.experience'));
  
  // 测试职位获取
  console.log('当前职位:', GameState.getPosition());
  
  unsubscribe();
</script>
```

验证控制台输出正确。

- [x] **步骤 8：Commit state 模块**

```bash
git add game/js/state.js
git commit -m "feat(game): add state management module with subscription"
```

---

### 任务 3：界面组件模块

**文件：**
- 创建：`game/js/ui.js`
- 创建：`game/css/game.css`

- [x] **步骤 1：创建 game.css 基础样式**

创建文件 `game/css/game.css`：

```css
/* 游戏基础样式 */

:root {
  --color-bg: #1a1a2e;
  --color-surface: #16213e;
  --color-card: #0f3460;
  --color-accent: #e94560;
  --color-gold: #ffc107;
  --color-text: #eaeaea;
  --color-muted: #8b8b8b;
  
  --font-main: 'Microsoft YaHei', sans-serif;
  
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  
  --shadow-sm: 0 2px 4px rgba(0,0,0,0.2);
  --shadow-md: 0 4px 8px rgba(0,0,0,0.3);
  --shadow-lg: 0 8px 16px rgba(0,0,0,0.4);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: var(--font-main);
  background: var(--color-bg);
  color: var(--color-text);
  min-height: 100vh;
}

/* 待扩展 */
```

- [x] **步骤 2：添加布局样式**

```css
/* 主布局 */
.game-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

/* 头部 */
.game-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  margin-bottom: 20px;
}

.game-header .user-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.game-header .user-name {
  font-size: 18px;
  font-weight: 600;
}

.game-header .user-position {
  padding: 4px 12px;
  background: var(--color-accent);
  border-radius: var(--radius-sm);
  font-size: 14px;
}

.game-header .ai-assistant-btn {
  padding: 8px 16px;
  background: var(--color-card);
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-md);
  color: var(--color-gold);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.game-header .ai-assistant-btn:hover {
  background: var(--color-gold);
  color: var(--color-bg);
}

/* 导航标签 */
.nav-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}

.nav-tab {
  padding: 10px 20px;
  background: var(--color-surface);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.2s;
}

.nav-tab:hover {
  background: var(--color-card);
}

.nav-tab.active {
  background: var(--color-accent);
}
```

- [x] **步骤 3：添加卡片样式**

```css
/* 任务卡片 */
.task-card {
  background: var(--color-card);
  border-radius: var(--radius-lg);
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-md);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.task-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}

.task-card .task-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
}

.task-card .task-type {
  font-size: 12px;
  color: var(--color-muted);
  margin-bottom: 12px;
}

.task-card .task-progress {
  height: 6px;
  background: var(--color-surface);
  border-radius: 3px;
  margin-bottom: 12px;
}

.task-card .task-progress-bar {
  height: 100%;
  background: var(--color-accent);
  border-radius: 3px;
  transition: width 0.3s;
}

.task-card .task-btn {
  padding: 8px 16px;
  background: var(--color-accent);
  border-radius: var(--radius-sm);
  color: white;
  cursor: pointer;
}

/* 信息面板 */
.info-panel {
  background: var(--color-surface);
  border-radius: var(--radius-md);
  padding: 16px;
}

.info-panel .panel-title {
  font-size: 14px;
  color: var(--color-muted);
  margin-bottom: 8px;
}

.info-panel .panel-content {
  font-size: 16px;
}
```

- [x] **步骤 4：添加对话框样式**

```css
/* 对话框遮罩 */
.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.8);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.dialog-box {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: 24px;
  max-width: 500px;
  width: 90%;
  box-shadow: var(--shadow-lg);
}

.dialog-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: var(--color-card);
  margin: 0 auto 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 32px;
}

.dialog-content {
  font-size: 16px;
  line-height: 1.6;
  margin-bottom: 20px;
  min-height: 80px;
}

.dialog-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.dialog-btn {
  padding: 10px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-size: 14px;
}

.dialog-btn.primary {
  background: var(--color-accent);
  color: white;
}

.dialog-btn.secondary {
  background: var(--color-card);
  color: var(--color-text);
}
```

- [x] **步骤 5：添加奖励动画样式**

```css
/* 奖励弹出 */
.reward-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.9);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1100;
}

.reward-box {
  background: linear-gradient(135deg, var(--color-card), var(--color-surface));
  border: 2px solid var(--color-gold);
  border-radius: var(--radius-lg);
  padding: 32px;
  text-align: center;
  animation: reward-appear 0.5s ease-out;
}

@keyframes reward-appear {
  from {
    transform: scale(0.5);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.reward-title {
  font-size: 24px;
  color: var(--color-gold);
  margin-bottom: 20px;
}

.reward-item {
  padding: 8px 16px;
  background: var(--color-bg);
  border-radius: var(--radius-sm);
  margin: 8px 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  animation: reward-drop 0.3s ease-out;
  animation-delay: calc(var(--index) * 0.1s);
  opacity: 0;
  animation-fill-mode: forwards;
}

@keyframes reward-drop {
  from {
    transform: translateY(-20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.reward-icon {
  font-size: 20px;
}
```

- [x] **步骤 6：将完整样式写入 game.css**

合并步骤 1-5 的代码，写入 `game/css/game.css`。

- [x] **步骤 7：创建 ui.js 组件模块**

创建文件 `game/js/ui.js`：

```javascript
/**
 * UI 组件模块
 * 提供界面渲染和交互函数
 */

window.GameUI = {
  // 待实现
};
```

- [x] **步骤 8：实现对话框组件**

```javascript
window.GameUI = {
  /**
   * 显示对话框（老王对话）
   * @param {Object} options { avatar, content, buttons }
   * @returns {Promise} 用户选择后 resolve
   */
  showDialog(options) {
    const { avatar = '👤', content = '', buttons = [] } = options;
    
    // 创建遮罩
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';
    
    // 创建对话框
    const box = document.createElement('div');
    box.className = 'dialog-box';
    
    // 头像
    const avatarEl = document.createElement('div');
    avatarEl.className = 'dialog-avatar';
    avatarEl.textContent = avatar;
    box.appendChild(avatarEl);
    
    // 内容（逐字动画）
    const contentEl = document.createElement('div');
    contentEl.className = 'dialog-content';
    box.appendChild(contentEl);
    
    // 逐字显示动画
    this._animateText(contentEl, content);
    
    // 按钮
    const buttonsEl = document.createElement('div');
    buttonsEl.className = 'dialog-buttons';
    box.appendChild(buttonsEl);
    
    return new Promise(resolve => {
      buttons.forEach(btn => {
        const buttonEl = document.createElement('button');
        buttonEl.className = `dialog-btn ${btn.primary ? 'primary' : 'secondary'}`;
        buttonEl.textContent = btn.text;
        buttonEl.onclick = () => {
          overlay.remove();
          resolve(btn.value);
        };
        buttonsEl.appendChild(buttonEl);
      });
    });
  },
  
  /**
   * 逐字显示文本动画
   * @param {HTMLElement} el 目标元素
   * @param {string} text 文本内容
   */
  _animateText(el, text) {
    el.textContent = '';
    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        el.textContent += text[index];
        index++;
      } else {
        clearInterval(interval);
      }
    }, 50); // 每50ms显示一个字
  }
};
```

- [x] **步骤 9：实现奖励弹出组件**

```javascript
/**
 * 显示奖励弹出
 * @param {Object} rewards { title, items: [{icon, text}] }
 * @returns {Promise} 用户点击后 resolve
 */
showReward(rewards) {
  const { title = '任务完成', items = [] } = rewards;
  
  const overlay = document.createElement('div');
  overlay.className = 'reward-overlay';
  
  const box = document.createElement('div');
  box.className = 'reward-box';
  
  const titleEl = document.createElement('div');
  titleEl.className = 'reward-title';
  titleEl.textContent = `✨ ${title} ✨`;
  box.appendChild(titleEl);
  
  const listEl = document.createElement('div');
  listEl.className = 'reward-list';
  box.appendChild(listEl);
  
  items.forEach((item, index) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'reward-item';
    itemEl.style.setProperty('--index', index);
    itemEl.innerHTML = `<span class="reward-icon">${item.icon}</span> ${item.text}`;
    listEl.appendChild(itemEl);
  });
  
  const closeBtn = document.createElement('button');
  closeBtn.className = 'dialog-btn primary';
  closeBtn.textContent = '继续';
  closeBtn.style.marginTop = '20px';
  closeBtn.onclick = () => {
    overlay.remove();
  };
  box.appendChild(closeBtn);
  
  overlay.appendChild(box);
  document.body.appendChild(overlay);
},
```

- [x] **步骤 10：实现任务卡片渲染**

```javascript
/**
 * 渲染任务卡片
 * @param {Object} task 任务数据
 * @param {HTMLElement} container 容器元素
 */
renderTaskCard(task, container) {
  const card = document.createElement('div');
  card.className = 'task-card';
  
  const title = document.createElement('div');
  title.className = 'task-title';
  title.textContent = task.name;
  card.appendChild(title);
  
  const type = document.createElement('div');
  type.className = 'task-type';
  type.textContent = `${task.type === 'main' ? '主线任务' : '支线任务'} · ${task.stage}`;
  card.appendChild(type);
  
  if (task.progress > 0) {
    const progress = document.createElement('div');
    progress.className = 'task-progress';
    const bar = document.createElement('div');
    bar.className = 'task-progress-bar';
    bar.style.width = `${task.progress}%`;
    progress.appendChild(bar);
    card.appendChild(progress);
  }
  
  const btn = document.createElement('button');
  btn.className = 'task-btn';
  btn.textContent = task.progress > 0 ? '继续任务' : '开始任务';
  btn.onclick = () => this._onTaskClick(task);
  card.appendChild(btn);
  
  container.appendChild(card);
},

/**
 * 任务点击回调（待 Phase 3 实现）
 */
_onTaskClick(task) {
  console.log('任务点击:', task.name);
},
```

- [x] **步骤 11：实现导航标签渲染**

```javascript
/**
 * 渲染导航标签
 * @param {Array} tabs 标签列表 [{name, active}]
 * @param {HTMLElement} container 容器
 * @param {Function} onChange 切换回调
 */
renderNavTabs(tabs, container, onChange) {
  const nav = document.createElement('div');
  nav.className = 'nav-tabs';
  
  tabs.forEach(tab => {
    const tabEl = document.createElement('div');
    tabEl.className = `nav-tab ${tab.active ? 'active' : ''}`;
    tabEl.textContent = tab.name;
    tabEl.onclick = () => {
      nav.querySelectorAll('.nav-tab').forEach(el => el.classList.remove('active'));
      tabEl.classList.add('active');
      if (onChange) onChange(tab.id);
    };
    nav.appendChild(tabEl);
  });
  
  container.appendChild(nav);
},
```

- [x] **步骤 12：实现信息面板渲染**

```javascript
/**
 * 渲染信息面板
 * @param {Object} panel {title, content}
 * @param {HTMLElement} container 容器
 */
renderInfoPanel(panel, container) {
  const el = document.createElement('div');
  el.className = 'info-panel';
  
  const title = document.createElement('div');
  title.className = 'panel-title';
  title.textContent = panel.title;
  el.appendChild(title);
  
  const content = document.createElement('div');
  content.className = 'panel-content';
  content.textContent = panel.content;
  el.appendChild(content);
  
  container.appendChild(el);
},
```

- [x] **步骤 13：将完整代码写入 ui.js**

合并步骤 7-12 的代码，写入 `game/js/ui.js`。

- [x] **步骤 14：手动测试 UI 组件**

更新测试页面：

```html
<script src="js/storage.js"></script>
<script src="js/state.js"></script>
<script src="js/ui.js"></script>
<link rel="stylesheet" href="css/game.css">
<script>
  // 测试对话框
  GameUI.showDialog({
    avatar: '👨',
    content: '欢迎来到自营交易团队！我是老王，以后跟着我学交易。准备好了吗？',
    buttons: [
      { text: '开始', value: 'start', primary: true },
      { text: '再看看', value: 'wait' }
    ]
  }).then(result => {
    console.log('用户选择:', result);
    
    // 测试奖励弹出
    GameUI.showReward({
      title: '学徒入职',
      items: [
        { icon: '💰', text: '虚拟资金 +10000' },
        { icon: '⭐', text: '经验值 +10' },
        { icon: '🏆', text: '称号：新人学徒' }
      ]
    });
  });
</script>
```

验证对话框和奖励动画正常工作。

- [x] **步骤 15：Commit UI 组件和样式**

```bash
git add game/js/ui.js game/css/game.css
git commit -m "feat(game): add UI components (dialog, reward, cards) and styles"
```

---

### 任务 4：游戏主入口与初始化

**文件：**
- 创建：`game/index.html`
- 创建：`game/js/game.js`

- [x] **步骤 1：创建 game.js 主模块**

创建文件 `game/js/game.js`：

```javascript
/**
 * 游戏主模块
 * 初始化和管理游戏流程
 */

window.Game = {
  initialized: false,
  
  /**
   * 初始化游戏
   */
  init() {
    if (this.initialized) return;
    
    // 初始化状态
    window.GameState.init();
    
    // 渲染主界面
    this.renderMainUI();
    
    // 检查是否新用户
    this.checkNewUser();
    
    this.initialized = true;
    console.log('游戏初始化完成');
  },
  
  /**
   * 渲染主界面
   */
  renderMainUI() {
    const container = document.querySelector('.game-container');
    if (!container) return;
    
    // 清空容器
    container.innerHTML = '';
    
    // 渲染头部
    this.renderHeader(container);
    
    // 渲染导航
    this.renderNav(container);
    
    // 渲染主内容区
    this.renderMainContent(container);
    
    // 渲染老王消息区
    this.renderMessageBar(container);
  },
  
  /**
   * 渲染头部
   */
  renderHeader(container) {
    const state = window.GameState.get();
    const position = window.GameState.getPosition();
    
    const header = document.createElement('header');
    header.className = 'game-header';
    
    header.innerHTML = `
      <div class="user-info">
        <span class="user-name">${state.user.name}</span>
        <span class="user-position">${position.displayName} Lv.${state.user.level}</span>
      </div>
      <button class="ai-assistant-btn" onclick="Game.openAIAssistant()">🤖 AI助手</button>
    `;
    
    container.appendChild(header);
  },
  
  /**
   * 渲染导航标签
   */
  renderNav(container) {
    const tabs = [
      { id: 'tasks', name: '当前任务', active: true },
      { id: 'skills', name: '技能树', active: false },
      { id: 'growth', name: '成长墙', active: false },
      { id: 'market', name: '市场概览', active: false }
    ];
    
    const navContainer = document.createElement('div');
    window.GameUI.renderNavTabs(tabs, navContainer, (tabId) => {
      this.switchTab(tabId);
    });
    container.appendChild(navContainer);
  },
  
  /**
   * 切换标签
   */
  switchTab(tabId) {
    console.log('切换到:', tabId);
    // Phase 3 实现具体内容
  },
  
  /**
   * 渲染主内容区
   */
  renderMainContent(container) {
    const main = document.createElement('main');
    main.className = 'game-main';
    
    // 当前任务区
    const taskSection = document.createElement('section');
    taskSection.className = 'task-section';
    taskSection.innerHTML = '<h2>进行中的任务</h2>';
    
    // 添加示例任务卡片
    const state = window.GameState.get();
    if (state.tasks.current) {
      window.GameUI.renderTaskCard(state.tasks.current, taskSection);
    } else {
      const emptyHint = document.createElement('p');
      emptyHint.textContent = '暂无进行中的任务';
      emptyHint.style.color = 'var(--color-muted)';
      taskSection.appendChild(emptyHint);
    }
    
    main.appendChild(taskSection);
    container.appendChild(main);
    
    // 信息面板区
    this.renderInfoPanels(container);
  },
  
  /**
   * 渲染信息面板
   */
  renderInfoPanels(container) {
    const state = window.GameState.get();
    
    const panelsRow = document.createElement('div');
    panelsRow.style.display = 'flex';
    panelsRow.style.gap = '16px';
    panelsRow.style.marginTop = '20px';
    
    // 支线任务数
    const sideTasks = document.createElement('div');
    sideTasks.style.flex = '1';
    window.GameUI.renderInfoPanel({
      title: '支线任务',
      content: `${state.tasks.available.length} 个可做`
    }, sideTasks);
    
    // 虚拟资金
    const money = document.createElement('div');
    money.style.flex = '1';
    window.GameUI.renderInfoPanel({
      title: '虚拟资金',
      content: `¥ ${state.resources.virtualMoney.toLocaleString()}`
    }, money);
    
    // 经验值
    const exp = document.createElement('div');
    exp.style.flex = '1';
    window.GameUI.renderInfoPanel({
      title: '经验值',
      content: state.user.experience
    }, exp);
    
    panelsRow.appendChild(sideTasks);
    panelsRow.appendChild(money);
    panelsRow.appendChild(exp);
    container.appendChild(panelsRow);
  },
  
  /**
   * 渲染老王消息区
   */
  renderMessageBar(container) {
    const bar = document.createElement('div');
    bar.className = 'message-bar';
    bar.style.background = 'var(--color-surface)';
    bar.style.padding = '16px';
    bar.style.borderRadius = 'var(--radius-md)';
    bar.style.marginTop = '20px';
    
    bar.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-size: 24px;">👨</span>
        <div>
          <div style="font-weight: 600; margin-bottom: 4px;">老王</div>
          <div style="color: var(--color-muted);">欢迎来到团队，有什么不懂的问我。</div>
        </div>
      </div>
      <button class="dialog-btn secondary" style="margin-top: 12px;" onclick="Game.chatWithWang()">回复老王</button>
    `;
    
    container.appendChild(bar);
  },
  
  /**
   * 检查新用户
   */
  async checkNewUser() {
    const state = window.GameState.get();
    const isNew = state.records.createdAt === state.records.lastLoginAt;
    
    if (isNew) {
      // 新用户入职对话
      const result = await window.GameUI.showDialog({
        avatar: '👨',
        content: '哟，新来的？欢迎加入自营交易团队。我是老王，在这儿混了十年了。\n\n期货这东西，亏钱容易赚钱难。但你既然来了，我就教你几招。\n\n准备好了没？',
        buttons: [
          { text: '开始', value: 'start', primary: true },
          { text: '先了解一下', value: 'intro' }
        ]
      });
      
      // 更新登录时间
      window.GameState.set('records.lastLoginAt', Date.now());
      
      // 显示入职奖励
      window.GameUI.showReward({
        title: '学徒入职',
        items: [
          { icon: '💰', text: '虚拟资金 +10,000' },
          { icon: '⭐', text: '经验值 +10' },
          { icon: '🏆', text: '称号：新人学徒' }
        ]
      });
    }
  },
  
  /**
   * 打开 AI 助手（Phase 2 实现）
   */
  openAIAssistant() {
    console.log('AI助手功能待实现');
  },
  
  /**
   * 与老王对话（Phase 2 实现）
   */
  chatWithWang() {
    console.log('老王对话功能待实现');
  }
};
```

- [x] **步骤 2：创建游戏入口页面**

创建文件 `game/index.html`：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>量化交易养成游戏 - 自营交易团队</title>
  <link rel="stylesheet" href="css/game.css">
</head>
<body>
  <div class="game-container">
    <!--内容由 game.js 渲染-->
  </div>
  
  <!-- 脚本按依赖顺序加载 -->
  <script src="js/storage.js"></script>
  <script src="js/state.js"></script>
  <script src="js/ui.js"></script>
  <script src="js/game.js"></script>
  
  <!-- 启动游戏 -->
  <script>
    window.Game.init();
  </script>
</body>
</html>
```

- [x] **步骤 3：启动本地服务器测试**

运行：

```bash
npx http-server /Users/jieson/Documents/ai-futures-quant-tutorial/game -p 8081 -c-1
```

打开 http://localhost:8081 验证：
- 页面正常显示
- 新用户入职对话弹出
- 点击按钮后奖励弹出
- 界面元素渲染正确

- [x] **步骤 4：Commit 游戏入口**

```bash
git add game/index.html game/js/game.js
git commit -m "feat(game): add main game entry and initialization"
```

---

### 任务 5：集成到教程网站导航

**文件：**
- 修改：`website/index.html`
- 修改：`website/css/style.css`

- [x] **步骤 1：在教程网站导航中添加游戏入口**

修改 `website/index.html` 的导航部分（约第19-25行）：

```html
<nav>
    <div class="container">
        <ul class="nav-menu">
            <li><a href="index.html" class="active">首页</a></li>
            <li><a href="content/modules.html">教程目录</a></li>
            <li><a href="content/appendix-varieties.html">品种速查</a></li>
            <li><a href="../game/index.html" class="game-link">🎮 量化养成</a></li>
        </ul>
    </div>
</nav>
```

- [x] **步骤 2：添加游戏入口按钮样式**

在 `website/css/style.css` 添加样式：

```css
/* 游戏入口按钮 */
.game-link {
  background: linear-gradient(135deg, #e94560, #ff6b6b);
  padding: 8px 16px;
  border-radius: 20px;
  font-weight: 600;
  transition: all 0.3s;
}

.game-link:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(233, 69, 96, 0.4);
}
```

- [x] **步骤 3：测试导航链接**

启动教程网站：

```bash
npm run serve
```

打开 http://localhost:8080 验证导航栏的"🎮 量化养成"按钮正常，点击能跳转到游戏页面。

- [x] **步骤 4：Commit 导航集成**

```bash
git add website/index.html website/css/style.css
git commit -m "feat: add game entry link to tutorial website navigation"
```

---

### 任务 6：清理测试文件并完成 Phase 1

- [x] **步骤 1：删除测试文件**

```bash
rm /Users/jieson/Documents/ai-futures-quant-tutorial/game/test-storage.html
```

- [x] **步骤 2：确认文件结构**

运行：

```bash
ls -la /Users/jieson/Documents/ai-futures-quant-tutorial/game/
ls -la /Users/jieson/Documents/ai-futures-quant-tutorial/game/js/
ls -la /Users/jieson/Documents/ai-futures-quant-tutorial/game/css/
```

确认文件：
- `game/index.html`
- `game/js/storage.js`
- `game/js/state.js`
- `game/js/ui.js`
- `game/js/game.js`
- `game/css/game.css`

- [x] **步骤 3：最终 Commit**

```bash
git add -A
git commit -m "feat(game): complete Phase 1 - game framework and basic UI"
```

---

## Phase 1 完成检查

完成标志：
- [x] 游戏页面可独立访问
- [x] 数据持久化正常（localStorage）
- [x] 状态管理可订阅变更
- [x] UI组件可渲染对话框、奖励、卡片
- [x] 新用户入职流程正常
- [x] 教程网站导航有游戏入口

---

*Phase 1 实现计划完成。后续 Phase 2-4 将单独编写计划。*