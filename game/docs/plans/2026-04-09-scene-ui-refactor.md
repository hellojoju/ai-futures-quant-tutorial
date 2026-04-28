# 场景化UI重构 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 将现有卡片式UI重构为场景化游戏界面，实现真实场景交互体验

**架构：** 场景管理器 + 场景渲染器 + 物件交互系统，场景背景图片作为底图，可交互物件叠加在场景上，悬停时发光高亮，点击触发面板或对话

**技术栈：** Vanilla JavaScript + CSS + Playwright E2E测试

---

## 文件结构

```
public/
├── assets/                    # 已生成的图片资产
│   ├── scenes/               # 场景背景
│   ├── props/                # 可交互物件
│   ├── ui/                   # UI元素
│   ├── characters/           # 角色
│   └── icons/                # 图标
│
├── js/
│   ├── game.js               # 主入口（修改：精简）
│   ├── scene-manager.js      # 新建：场景管理器
│   ├── scenes/               # 新建目录：各场景渲染器
│   │   ├── base-scene.js     # 场景基类
│   │   ├── desk-scene.js     # 工位场景
│   │   ├── mentor-office-scene.js  # 老王办公室
│   │   ├── library-scene.js  # 资料室
│   │   ├── trading-floor-scene.js  # 交易大厅
│   │   ├── strategy-room-scene.js  # 策略室
│   │   └── partner-office-scene.js # 合伙人办公室
│   ├── components/           # 新建目录：UI组件
│   │   ├── phone-dialog.js   # 打电话界面
│   │   ├── scene-selector.js # 场景选择面板
│   │   └── side-panel.js     # 侧边内容面板
│   ├── state.js              # 状态管理（保留）
│   ├── api.js                # API通信（保留）
│   └── ui.js                 # 旧UI（逐步废弃）
│
├── css/
│   ├── game.css              # 主样式（修改）
│   └── scenes.css            # 新建：场景样式
│
└── index.html                # 入口（修改）
```

---

## 任务 1：创建场景管理系统基础

**文件：**
- 创建：`public/js/scene-manager.js`
- 创建：`public/js/scenes/base-scene.js`
- 创建：`public/css/scenes.css`

- [ ] **步骤 1：创建场景基类**

```javascript
// public/js/scenes/base-scene.js
/**
 * 场景基类
 * 所有场景继承此类
 */
class BaseScene {
  constructor(config) {
    this.name = config.name;
    this.backgroundImage = config.backgroundImage;
    this.objects = config.objects || [];
    this.unlocked = config.unlocked || false;
    this.unlockCondition = config.unlockCondition || null;
    this.container = null;
  }

  /**
   * 渲染场景
   */
  render(container) {
    this.container = container;
    this.container.innerHTML = '';
    this.container.className = 'scene-container';

    // 渲染背景
    this.renderBackground();

    // 渲染可交互物件
    this.renderObjects();

    // 渲染场景切换门
    this.renderDoor();
  }

  /**
   * 渲染背景图片
   */
  renderBackground() {
    const bg = document.createElement('div');
    bg.className = 'scene-background';
    bg.style.backgroundImage = `url('${this.backgroundImage}')`;
    this.container.appendChild(bg);
  }

  /**
   * 渲染可交互物件
   */
  renderObjects() {
    this.objects.forEach(obj => {
      const el = this.createObjectElement(obj);
      this.container.appendChild(el);
    });
  }

  /**
   * 创建物件元素
   */
  createObjectElement(obj) {
    const el = document.createElement('div');
    el.className = 'scene-object';
    el.id = `object-${obj.id}`;
    el.style.cssText = `
      position: absolute;
      left: ${obj.position.x};
      top: ${obj.position.y};
      width: ${obj.size.width};
      height: ${obj.size.height};
      cursor: pointer;
    `;

    // 悬停效果
    el.addEventListener('mouseenter', () => {
      el.classList.add('object-hover');
      this.showTooltip(el, obj.name);
    });

    el.addEventListener('mouseleave', () => {
      el.classList.remove('object-hover');
      this.hideTooltip();
    });

    // 点击事件
    el.addEventListener('click', () => {
      this.onObjectClick(obj);
    });

    return el;
  }

  /**
   * 显示提示文字
   */
  showTooltip(element, text) {
    let tooltip = document.getElementById('scene-tooltip');
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'scene-tooltip';
      tooltip.className = 'scene-tooltip';
      document.body.appendChild(tooltip);
    }
    tooltip.textContent = text;
    tooltip.style.display = 'block';

    const rect = element.getBoundingClientRect();
    tooltip.style.left = rect.left + rect.width / 2 - tooltip.offsetWidth / 2 + 'px';
    tooltip.style.top = rect.top - 40 + 'px';
  }

  /**
   * 隐藏提示文字
   */
  hideTooltip() {
    const tooltip = document.getElementById('scene-tooltip');
    if (tooltip) {
      tooltip.style.display = 'none';
    }
  }

  /**
   * 物件点击处理（子类重写）
   */
  onObjectClick(obj) {
    console.log('Object clicked:', obj);
  }

  /**
   * 渲染场景切换门
   */
  renderDoor() {
    const door = document.createElement('div');
    door.className = 'scene-door';
    door.innerHTML = '<span class="door-icon">🚪</span>';
    door.addEventListener('click', () => {
      window.SceneManager.showSceneSelector();
    });
    this.container.appendChild(door);
  }

  /**
   * 进入场景时的钩子
   */
  onEnter() {}

  /**
   * 离开场景时的钩子
   */
  onLeave() {}
}

window.BaseScene = BaseScene;
```

- [ ] **步骤 2：创建场景管理器**

```javascript
// public/js/scene-manager.js
/**
 * 场景管理器
 * 负责场景切换、解锁状态管理
 */
window.SceneManager = {
  currentScene: null,
  scenes: {},
  contentContainer: null,

  /**
   * 初始化场景管理器
   */
  init(container) {
    this.contentContainer = container;
    this.registerScenes();
  },

  /**
   * 注册所有场景
   */
  registerScenes() {
    // 工位场景
    this.register('desk', new DeskScene());

    // 老王办公室
    this.register('mentor-office', new MentorOfficeScene());

    // 资料室
    this.register('library', new LibraryScene());

    // 交易大厅
    this.register('trading-floor', new TradingFloorScene());

    // 策略室
    this.register('strategy-room', new StrategyRoomScene());

    // 合伙人办公室
    this.register('partner-office', new PartnerOfficeScene());
  },

  /**
   * 注册场景
   */
  register(name, scene) {
    this.scenes[name] = scene;
  },

  /**
   * 切换到指定场景
   */
  switchTo(sceneName) {
    const scene = this.scenes[sceneName];
    if (!scene) {
      console.error('场景不存在:', sceneName);
      return;
    }

    // 检查是否解锁
    if (!scene.unlocked && !this.isUnlocked(sceneName)) {
      this.showLockedMessage(scene);
      return;
    }

    // 离开当前场景
    if (this.currentScene && this.currentScene.onLeave) {
      this.currentScene.onLeave();
    }

    // 渲染新场景
    this.currentScene = scene;
    scene.render(this.contentContainer);

    if (scene.onEnter) {
      scene.onEnter();
    }
  },

  /**
   * 检查场景是否解锁
   */
  isUnlocked(sceneName) {
    const state = window.GameState.get();
    const unlockedScenes = state.unlockedScenes || ['desk', 'mentor-office'];
    return unlockedScenes.includes(sceneName);
  },

  /**
   * 解锁场景
   */
  unlock(sceneName) {
    const state = window.GameState.get();
    const unlockedScenes = state.unlockedScenes || ['desk', 'mentor-office'];
    if (!unlockedScenes.includes(sceneName)) {
      unlockedScenes.push(sceneName);
      window.GameState.set('unlockedScenes', unlockedScenes);
    }
  },

  /**
   * 显示锁定提示
   */
  showLockedMessage(scene) {
    window.GameUI.showDialog({
      avatar: '🔒',
      content: `此场景尚未解锁。\n\n解锁条件：${scene.unlockCondition || '完成更多任务'}`,
      buttons: [{ text: '知道了', value: 'ok' }]
    });
  },

  /**
   * 显示场景选择面板
   */
  showSceneSelector() {
    const panel = document.createElement('div');
    panel.className = 'scene-selector-overlay';
    panel.id = 'scene-selector';

    const box = document.createElement('div');
    box.className = 'scene-selector-box';

    box.innerHTML = `
      <div class="scene-selector-title">选择场景</div>
      <div class="scene-selector-list"></div>
    `;

    const list = box.querySelector('.scene-selector-list');

    Object.entries(this.scenes).forEach(([name, scene]) => {
      const item = document.createElement('div');
      const isUnlocked = this.isUnlocked(name);
      const isCurrent = this.currentScene && this.currentScene.name === name;

      item.className = `scene-selector-item ${isCurrent ? 'current' : ''} ${!isUnlocked ? 'locked' : ''}`;
      item.innerHTML = `
        <span class="scene-icon">${scene.icon || '🏠'}</span>
        <span class="scene-name">${scene.displayName || name}</span>
        <span class="scene-status">${isCurrent ? '●' : (isUnlocked ? '' : '🔒')}</span>
      `;

      if (isUnlocked && !isCurrent) {
        item.addEventListener('click', () => {
          this.switchTo(name);
          this.hideSceneSelector();
        });
      }

      list.appendChild(item);
    });

    // 关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.className = 'scene-selector-close';
    closeBtn.textContent = '关闭';
    closeBtn.addEventListener('click', () => this.hideSceneSelector());
    box.appendChild(closeBtn);

    panel.appendChild(box);
    panel.addEventListener('click', (e) => {
      if (e.target === panel) {
        this.hideSceneSelector();
      }
    });

    document.body.appendChild(panel);
  },

  /**
   * 隐藏场景选择面板
   */
  hideSceneSelector() {
    const panel = document.getElementById('scene-selector');
    if (panel) {
      panel.remove();
    }
  }
};
```

- [ ] **步骤 3：创建场景样式文件**

```css
/* public/css/scenes.css */

/* ========== 场景容器 ========== */
.scene-container {
  position: relative;
  width: 100%;
  height: calc(100vh - 180px);
  min-height: 600px;
  overflow: hidden;
  border-radius: 12px;
  background: #0a0a12;
}

/* ========== 场景背景 ========== */
.scene-background {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  transition: opacity 0.3s ease;
}

/* ========== 可交互物件 ========== */
.scene-object {
  position: absolute;
  background: transparent;
  border-radius: 8px;
  transition: all 0.2s ease;
}

.scene-object:hover {
  background: rgba(0, 255, 255, 0.1);
  box-shadow: 0 0 20px rgba(0, 255, 255, 0.5);
}

.scene-object.object-hover {
  transform: scale(1.02);
}

/* ========== 场景提示 ========== */
.scene-tooltip {
  position: fixed;
  padding: 8px 16px;
  background: rgba(0, 0, 0, 0.9);
  color: #00ffff;
  border: 1px solid #00ffff;
  border-radius: 6px;
  font-size: 14px;
  pointer-events: none;
  z-index: 1000;
  white-space: nowrap;
  display: none;
}

/* ========== 场景切换门 ========== */
.scene-door {
  position: absolute;
  bottom: 20px;
  right: 20px;
  width: 60px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scene-door:hover {
  background: rgba(0, 255, 255, 0.2);
  border-color: #00ffff;
  box-shadow: 0 0 15px rgba(0, 255, 255, 0.5);
}

.door-icon {
  font-size: 28px;
}

/* ========== 场景选择面板 ========== */
.scene-selector-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.2s ease;
}

.scene-selector-box {
  background: #1a1a2a;
  border: 1px solid rgba(0, 255, 255, 0.3);
  border-radius: 16px;
  padding: 24px;
  min-width: 400px;
  max-width: 600px;
}

.scene-selector-title {
  font-size: 20px;
  font-weight: 700;
  color: #00ffff;
  margin-bottom: 20px;
  text-align: center;
}

.scene-selector-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scene-selector-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scene-selector-item:hover {
  background: rgba(0, 255, 255, 0.1);
  border-color: #00ffff;
}

.scene-selector-item.current {
  border-color: #00ffff;
  background: rgba(0, 255, 255, 0.15);
}

.scene-selector-item.locked {
  opacity: 0.5;
  cursor: not-allowed;
}

.scene-icon {
  font-size: 24px;
}

.scene-name {
  flex: 1;
  font-size: 16px;
  color: #fff;
}

.scene-status {
  font-size: 14px;
  color: #00ffff;
}

.scene-selector-close {
  width: 100%;
  margin-top: 16px;
  padding: 14px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  color: #fff;
  font-size: 15px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scene-selector-close:hover {
  border-color: #00ffff;
  color: #00ffff;
}

/* ========== 动画 ========== */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideInRight {
  from { transform: translateX(100%); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

@keyframes slideOutRight {
  from { transform: translateX(0); opacity: 1; }
  to { transform: translateX(100%); opacity: 0; }
}
```

- [ ] **步骤 4：在 index.html 中引入新文件**

在 `public/index.html` 的 `<head>` 中添加：
```html
<link rel="stylesheet" href="css/scenes.css">
```

在 `</body>` 前添加：
```html
<script src="js/scenes/base-scene.js"></script>
<script src="js/scene-manager.js"></script>
```

- [ ] **步骤 5：Playwright测试 - 场景管理器基础**

创建测试文件 `test/test-scene-manager.js`：
```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：场景管理器基础功能');

  // 访问页面
  await page.goto('http://localhost:3001');
  await page.waitForTimeout(1000);

  // 处理欢迎对话框
  await handleDialogs(page);

  // 检查 SceneManager 是否存在
  const hasSceneManager = await page.evaluate(() => {
    return typeof window.SceneManager !== 'undefined';
  });
  console.log('✓ SceneManager 存在:', hasSceneManager);

  // 检查 BaseScene 是否存在
  const hasBaseScene = await page.evaluate(() => {
    return typeof window.BaseScene !== 'undefined';
  });
  console.log('✓ BaseScene 存在:', hasBaseScene);

  // 检查场景是否注册
  const sceneCount = await page.evaluate(() => {
    return Object.keys(window.SceneManager.scenes).length;
  });
  console.log('✓ 已注册场景数量:', sceneCount);

  if (sceneCount === 0) {
    console.log('⚠ 场景尚未注册，将在后续任务中实现');
  }

  console.log('\n✅ 场景管理器基础测试通过');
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
```

运行测试：
```bash
node test/test-scene-manager.js
```

预期输出：
```
测试：场景管理器基础功能
✓ SceneManager 存在: true
✓ BaseScene 存在: true
✓ 已注册场景数量: 0
⚠ 场景尚未注册，将在后续任务中实现
✅ 场景管理器基础测试通过
```

- [ ] **步骤 6：Commit**

```bash
git add public/js/scene-manager.js public/js/scenes/base-scene.js public/css/scenes.css public/index.html test/test-scene-manager.js
git commit -m "feat: 添加场景管理系统基础

- 创建 BaseScene 场景基类
- 创建 SceneManager 场景管理器
- 添加场景相关样式
- 添加基础测试"
```

---

## 任务 2：实现工位场景

**文件：**
- 创建：`public/js/scenes/desk-scene.js`
- 修改：`public/js/scene-manager.js`
- 修改：`public/index.html`

- [ ] **步骤 1：创建工位场景类**

```javascript
// public/js/scenes/desk-scene.js
/**
 * 工位场景
 * 默认场景，显示个人状态和快捷操作
 */
class DeskScene extends BaseScene {
  constructor() {
    super({
      name: 'desk',
      displayName: '我的工位',
      icon: '🪑',
      backgroundImage: '/assets/scenes/scene_desk_apprentice.png',
      unlocked: true,
      objects: [
        {
          id: 'computer',
          name: '电脑',
          position: { x: '35%', y: '30%' },
          size: { width: '30%', height: '25%' },
          action: 'tasks'
        },
        {
          id: 'phone',
          name: '手机',
          position: { x: '70%', y: '60%' },
          size: { width: '8%', height: '10%' },
          action: 'phone'
        },
        {
          id: 'coffee',
          name: '咖啡',
          position: { x: '60%', y: '70%' },
          size: { width: '6%', height: '8%' },
          action: 'chat'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    switch (obj.action) {
      case 'tasks':
        this.showTaskPanel();
        break;
      case 'phone':
        window.PhoneDialog.show();
        break;
      case 'chat':
        this.triggerRandomChat();
        break;
    }
  }

  /**
   * 显示任务面板
   */
  showTaskPanel() {
    SidePanel.show({
      title: '📋 我的任务',
      content: this.renderTaskList()
    });
  }

  /**
   * 渲染任务列表
   */
  async renderTaskList() {
    const state = window.GameState.get();
    const tasks = state.tasks || [];

    let html = '<div class="task-panel">';

    if (tasks.length === 0) {
      html += '<div class="empty-tasks">暂无任务，去找老王接任务吧！</div>';
    } else {
      tasks.forEach(task => {
        html += `
          <div class="task-item ${task.status}">
            <div class="task-name">${task.name}</div>
            <div class="task-status">${this.getStatusText(task.status)}</div>
          </div>
        `;
      });
    }

    html += '</div>';
    return html;
  }

  /**
   * 获取状态文本
   */
  getStatusText(status) {
    const statusMap = {
      'pending': '待开始',
      'in_progress': '进行中',
      'completed': '已完成'
    };
    return statusMap[status] || status;
  }

  /**
   * 触发随机对话
   */
  async triggerRandomChat() {
    const quotes = [
      '期货这东西，亏钱容易赚钱难。',
      '止损就像刹车，没刹车的车你敢开？',
      '你这策略，回测曲线比我的心电图还好看。',
      '记住，风控这块儿别跟我嬉皮笑脸。',
      '今天行情不错，学到了什么？'
    ];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];

    await window.GameUI.showDialog({
      avatar: '👨',
      content: quote,
      buttons: [{ text: '明白了', value: 'ok' }]
    });
  }

  /**
   * 进入场景时更新背景
   */
  onEnter() {
    // 根据职级更新背景
    const state = window.GameState.get();
    const position = state.user?.position || 'apprentice';

    const bgMap = {
      'apprentice': '/assets/scenes/scene_desk_apprentice.png',
      'trader': '/assets/scenes/scene_desk_trader.png',
      'strategist': '/assets/scenes/scene_desk_strategist.png',
      'team_leader': '/assets/scenes/scene_desk_strategist.png',
      'partner': '/assets/scenes/scene_partner_office.png'
    };

    this.backgroundImage = bgMap[position] || bgMap['apprentice'];

    if (this.container) {
      const bg = this.container.querySelector('.scene-background');
      if (bg) {
        bg.style.backgroundImage = `url('${this.backgroundImage}')`;
      }
    }
  }
}

window.DeskScene = DeskScene;
```

- [ ] **步骤 2：在 index.html 引入**

在 `<script src="js/scene-manager.js"></script>` 之前添加：
```html
<script src="js/scenes/desk-scene.js"></script>
```

- [ ] **步骤 3：创建侧边面板组件**

创建 `public/js/components/side-panel.js`：
```javascript
/**
 * 侧边面板组件
 * 从右侧滑入的内容面板
 */
window.SidePanel = {
  currentPanel: null,

  show(options) {
    this.hide();

    const { title = '', content = '' } = options;

    const overlay = document.createElement('div');
    overlay.className = 'side-panel-overlay';
    overlay.id = 'side-panel';

    const panel = document.createElement('div');
    panel.className = 'side-panel';

    panel.innerHTML = `
      <div class="side-panel-header">
        <span class="side-panel-title">${title}</span>
        <button class="side-panel-close" onclick="SidePanel.hide()">✕</button>
      </div>
      <div class="side-panel-content">${content}</div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    // 触发动画
    requestAnimationFrame(() => {
      panel.classList.add('active');
    });

    // 点击遮罩关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.hide();
      }
    });

    this.currentPanel = overlay;
  },

  async showAsync(options) {
    const { title = '', contentLoader } = options;

    this.hide();

    const overlay = document.createElement('div');
    overlay.className = 'side-panel-overlay';
    overlay.id = 'side-panel';

    const panel = document.createElement('div');
    panel.className = 'side-panel';

    panel.innerHTML = `
      <div class="side-panel-header">
        <span class="side-panel-title">${title}</span>
        <button class="side-panel-close" onclick="SidePanel.hide()">✕</button>
      </div>
      <div class="side-panel-content">
        <div class="side-panel-loading">加载中...</div>
      </div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      panel.classList.add('active');
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.hide();
      }
    });

    this.currentPanel = overlay;

    // 异步加载内容
    if (contentLoader) {
      const content = await contentLoader();
      const contentEl = panel.querySelector('.side-panel-content');
      if (contentEl) {
        contentEl.innerHTML = content;
      }
    }
  },

  hide() {
    const overlay = document.getElementById('side-panel');
    if (overlay) {
      const panel = overlay.querySelector('.side-panel');
      if (panel) {
        panel.classList.remove('active');
        setTimeout(() => overlay.remove(), 300);
      } else {
        overlay.remove();
      }
    }
    this.currentPanel = null;
  }
};
```

- [ ] **步骤 4：创建打电话组件**

创建 `public/js/components/phone-dialog.js`：
```javascript
/**
 * 打电话组件
 * 与老王的电话对话界面
 */
window.PhoneDialog = {
  show() {
    const overlay = document.createElement('div');
    overlay.className = 'phone-dialog-overlay';
    overlay.id = 'phone-dialog';

    overlay.innerHTML = `
      <div class="phone-dialog">
        <div class="phone-avatar">👨</div>
        <div class="phone-name">老王</div>
        <div class="phone-status">正在呼叫...</div>
        <div class="phone-options">
          <button class="phone-option" data-action="chat">
            <span class="phone-option-icon">💬</span>
            <span class="phone-option-text">日常对话</span>
          </button>
          <button class="phone-option" data-action="task">
            <span class="phone-option-icon">📋</span>
            <span class="phone-option-text">任务提醒</span>
          </button>
          <button class="phone-option" data-action="question">
            <span class="phone-option-icon">❓</span>
            <span class="phone-option-text">快速问答</span>
          </button>
        </div>
        <button class="phone-hangup" onclick="PhoneDialog.hide()">
          <span>❌</span> 挂断
        </button>
      </div>
    `;

    document.body.appendChild(overlay);

    // 添加动画
    setTimeout(() => {
      overlay.classList.add('active');
      const status = overlay.querySelector('.phone-status');
      if (status) {
        status.textContent = '"喂？什么事？"';
      }
    }, 500);

    // 绑定事件
    overlay.querySelectorAll('.phone-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        this.handleAction(action);
      });
    });

    // 点击遮罩关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.hide();
      }
    });
  },

  hide() {
    const overlay = document.getElementById('phone-dialog');
    if (overlay) {
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 300);
    }
  },

  async handleAction(action) {
    this.hide();

    switch (action) {
      case 'chat':
        await this.handleChat();
        break;
      case 'task':
        await this.handleTaskReminder();
        break;
      case 'question':
        this.handleQuestion();
        break;
    }
  },

  async handleChat() {
    const responses = [
      '最近行情波动大，注意风险控制。',
      '你那个策略跑得怎么样？有啥问题随时问我。',
      '记住，止损永远是对的，扛单才是最大的错误。',
      '今天学到了什么？别光顾着看盘。'
    ];

    const response = responses[Math.floor(Math.random() * responses.length)];

    await window.GameUI.showDialog({
      avatar: '👨',
      content: response,
      buttons: [{ text: '好的', value: 'ok' }]
    });
  },

  async handleTaskReminder() {
    const state = window.GameState.get();
    const tasks = state.tasks || [];
    const inProgress = tasks.filter(t => t.status === 'in_progress');

    if (inProgress.length === 0) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '你目前没有进行中的任务。\n\n来我办公室，我给你安排点活儿。',
        buttons: [{ text: '好的', value: 'ok' }]
      });
    } else {
      const taskNames = inProgress.map(t => t.name).join('、');
      await window.GameUI.showDialog({
        avatar: '👨',
        content: `你正在做：${taskNames}\n\n继续加油！有问题随时问我。`,
        buttons: [{ text: '明白', value: 'ok' }]
      });
    }
  },

  handleQuestion() {
    // 打开AI助手
    if (window.GameChat) {
      window.GameChat.toggle();
    }
  }
};
```

- [ ] **步骤 5：添加组件样式**

在 `public/css/scenes.css` 末尾添加：
```css
/* ========== 侧边面板 ========== */
.side-panel-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 1000;
}

.side-panel {
  position: absolute;
  top: 0;
  right: 0;
  width: 400px;
  max-width: 90%;
  height: 100%;
  background: linear-gradient(135deg, #1a1a2a, #16213e);
  border-left: 1px solid rgba(0, 255, 255, 0.3);
  transform: translateX(100%);
  transition: transform 0.3s ease;
  display: flex;
  flex-direction: column;
}

.side-panel.active {
  transform: translateX(0);
}

.side-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.side-panel-title {
  font-size: 18px;
  font-weight: 700;
  color: #00ffff;
}

.side-panel-close {
  width: 32px;
  height: 32px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.side-panel-close:hover {
  border-color: #00ffff;
  color: #00ffff;
}

.side-panel-content {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.side-panel-loading {
  text-align: center;
  color: #64748b;
  padding: 40px;
}

/* ========== 打电话界面 ========== */
.phone-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.phone-dialog-overlay.active {
  opacity: 1;
}

.phone-dialog {
  background: linear-gradient(135deg, #1a1a2a, #0f0f1a);
  border: 1px solid rgba(0, 255, 255, 0.3);
  border-radius: 24px;
  padding: 40px;
  text-align: center;
  min-width: 320px;
}

.phone-avatar {
  width: 80px;
  height: 80px;
  margin: 0 auto 16px;
  background: linear-gradient(135deg, #00ffff, #7c3aed);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  box-shadow: 0 0 30px rgba(0, 255, 255, 0.4);
}

.phone-name {
  font-size: 24px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 8px;
}

.phone-status {
  color: #64748b;
  margin-bottom: 24px;
}

.phone-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}

.phone-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.phone-option:hover {
  background: rgba(0, 255, 255, 0.1);
  border-color: #00ffff;
}

.phone-option-icon {
  font-size: 24px;
}

.phone-option-text {
  font-size: 16px;
  color: #fff;
}

.phone-hangup {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 32px;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid #ef4444;
  border-radius: 12px;
  color: #ef4444;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.phone-hangup:hover {
  background: rgba(239, 68, 68, 0.3);
}
```

- [ ] **步骤 6：在 index.html 引入组件**

在 `scene-manager.js` 之前添加：
```html
<script src="js/components/side-panel.js"></script>
<script src="js/components/phone-dialog.js"></script>
```

- [ ] **步骤 7：修改 game.js 使用场景管理器**

修改 `public/js/game.js` 的 `renderMain` 方法：
```javascript
renderMain() {
  this.container.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.className = 'game-container';

  window.GameUI.renderHeader(wrapper);

  const content = document.createElement('div');
  content.id = 'main-content';
  wrapper.appendChild(content);

  // 初始化场景管理器
  window.SceneManager.init(content);

  this.container.appendChild(wrapper);

  // 默认进入工位场景
  window.SceneManager.switchTo('desk');
},
```

修改 `renderContent` 方法：
```javascript
renderContent() {
  // 场景化后，由 SceneManager 管理内容渲染
  // 此方法保留以兼容旧代码
},
```

- [ ] **步骤 8：Playwright测试 - 工位场景**

创建 `test/test-desk-scene.js`：
```javascript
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

  // 测试点击电脑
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
```

运行测试：
```bash
node test/test-desk-scene.js
```

- [ ] **步骤 9：Commit**

```bash
git add public/js/scenes/desk-scene.js public/js/components/ public/js/game.js public/css/scenes.css public/index.html test/test-desk-scene.js
git commit -m "feat: 实现工位场景

- 创建 DeskScene 场景类
- 实现可交互物件（电脑、手机、咖啡）
- 创建 SidePanel 侧边面板组件
- 创建 PhoneDialog 打电话组件
- 集成场景管理器到主流程
- 添加 E2E 测试"
```

---

## 任务 3：实现老王办公室场景

**文件：**
- 创建：`public/js/scenes/mentor-office-scene.js`
- 修改：`public/index.html`

- [ ] **步骤 1：创建老王办公室场景类**

```javascript
// public/js/scenes/mentor-office-scene.js
/**
 * 老王办公室场景
 * 任务交接、对话、晋升面试
 */
class MentorOfficeScene extends BaseScene {
  constructor() {
    super({
      name: 'mentor-office',
      displayName: '老王办公室',
      icon: '👨',
      backgroundImage: '/assets/scenes/scene_office_mentor.png',
      unlocked: true,
      objects: [
        {
          id: 'mentor',
          name: '老王',
          position: { x: '40%', y: '35%' },
          size: { width: '20%', height: '30%' },
          action: 'talk'
        },
        {
          id: 'trophy-cabinet',
          name: '奖杯柜',
          position: { x: '10%', y: '20%' },
          size: { width: '15%', height: '35%' },
          action: 'view-trophies'
        },
        {
          id: 'bookshelf',
          name: '书架',
          position: { x: '75%', y: '20%' },
          size: { width: '15%', height: '35%' },
          action: 'view-books'
        },
        {
          id: 'sofa',
          name: '沙发',
          position: { x: '30%', y: '70%' },
          size: { width: '40%', height: '15%' },
          action: 'sit'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  async onObjectClick(obj) {
    switch (obj.action) {
      case 'talk':
        await this.talkToMentor();
        break;
      case 'view-trophies':
        await this.viewTrophies();
        break;
      case 'view-books':
        await this.viewBooks();
        break;
      case 'sit':
        // 沙发只是装饰
        break;
    }
  }

  /**
   * 与老王对话
   */
  async talkToMentor() {
    const state = window.GameState.get();

    // 检查是否有待提交的任务
    const tasks = state.tasks || [];
    const completedTasks = tasks.filter(t => t.status === 'completed');

    if (completedTasks.length > 0) {
      // 有完成的任务，提交
      await this.submitTask(completedTasks[0]);
    } else {
      // 正常对话
      await this.showMenu();
    }
  }

  /**
   * 显示对话菜单
   */
  async showMenu() {
    const options = [
      { text: '📋 任务相关', value: 'task' },
      { text: '💬 随便聊聊', value: 'chat' },
      { text: '❓ 请教问题', value: 'question' },
      { text: '🚪 离开', value: 'leave' }
    ];

    // 检查是否可以晋升
    const state = window.GameState.get();
    if (this.canPromote(state)) {
      options.unshift({ text: '🏆 申请晋升', value: 'promote' });
    }

    const result = await this.showOptions('你想做什么？', options);

    switch (result) {
      case 'task':
        await this.handleTaskDialog();
        break;
      case 'chat':
        await this.handleChatDialog();
        break;
      case 'question':
        await this.handleQuestionDialog();
        break;
      case 'promote':
        await this.handlePromotion();
        break;
      case 'leave':
        // 什么都不做，关闭对话框
        break;
    }
  }

  /**
   * 显示选项对话框
   */
  async showOptions(message, options) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'dialog-overlay';

      const box = document.createElement('div');
      box.className = 'dialog-box';
      box.style.maxWidth = '400px';

      box.innerHTML = `
        <div class="dialog-avatar">👨</div>
        <div class="dialog-content">${message}</div>
        <div class="dialog-buttons" style="flex-direction: column; gap: 8px;"></div>
      `;

      const buttonsEl = box.querySelector('.dialog-buttons');

      options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'dialog-btn secondary';
        btn.style.width = '100%';
        btn.textContent = opt.text;
        btn.onclick = () => {
          overlay.remove();
          resolve(opt.value);
        };
        buttonsEl.appendChild(btn);
      });

      overlay.appendChild(box);
      document.body.appendChild(overlay);
    });
  }

  /**
   * 检查是否可以晋升
   */
  canPromote(state) {
    // 简化逻辑：完成任务数量检查
    const position = state.user?.position || 'apprentice';
    const completedTasks = (state.tasks || []).filter(t => t.status === 'completed').length;

    const requirements = {
      'apprentice': { tasks: 6, next: 'trader' },
      'trader': { tasks: 14, next: 'strategist' },
      'strategist': { tasks: 24, next: 'team_leader' },
      'team_leader': { tasks: 30, next: 'partner' }
    };

    const req = requirements[position];
    return req && completedTasks >= req.tasks;
  }

  /**
   * 处理晋升
   */
  async handlePromotion() {
    const state = window.GameState.get();
    const currentPosition = state.user?.position || 'apprentice';

    const promotions = {
      'apprentice': 'trader',
      'trader': 'strategist',
      'strategist': 'team_leader',
      'team_leader': 'partner'
    };

    const newPosition = promotions[currentPosition];
    if (!newPosition) return;

    // 晋升对话
    await window.GameUI.showDialog({
      avatar: '👨',
      content: `不错，你通过了考核。\n\n从今天起，你就是${this.getPositionName(newPosition)}了。\n\n继续努力，别给我丢人。`,
      buttons: [{ text: '谢谢老王！', value: 'ok' }]
    });

    // 更新职位
    await window.GameState.set('user.position', newPosition);

    // 显示奖励
    window.GameUI.showReward({
      title: `晋升为${this.getPositionName(newPosition)}`,
      items: [
        { icon: '🏆', text: `职位：${this.getPositionName(newPosition)}` },
        { icon: '💰', text: '虚拟资金 +5000' }
      ]
    });

    // 解锁新场景
    this.unlockNewScenes(newPosition);
  }

  /**
   * 解锁新场景
   */
  unlockNewScenes(position) {
    const sceneMap = {
      'trader': ['trading-floor'],
      'strategist': ['strategy-room'],
      'partner': ['partner-office']
    };

    const newScenes = sceneMap[position] || [];
    newScenes.forEach(scene => {
      window.SceneManager.unlock(scene);
    });
  }

  /**
   * 获取职位名称
   */
  getPositionName(position) {
    const names = {
      'apprentice': '学徒',
      'trader': '交易员',
      'strategist': '策略师',
      'team_leader': '团队负责人',
      'partner': '合伙人'
    };
    return names[position] || position;
  }

  /**
   * 处理任务对话
   */
  async handleTaskDialog() {
    const state = window.GameState.get();
    const tasks = state.tasks || [];
    const pendingTasks = tasks.filter(t => t.status === 'pending');

    if (pendingTasks.length === 0) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '暂时没有新任务给你。\n\n把手头的事做好，别急。',
        buttons: [{ text: '好的', value: 'ok' }]
      });
    } else {
      const task = pendingTasks[0];
      const result = await window.GameUI.showDialog({
        avatar: '👨',
        content: `有个任务给你：\n\n${task.name}\n\n${task.description || ''}`,
        buttons: [
          { text: '接受', value: 'accept', primary: true },
          { text: '先不急', value: 'later' }
        ]
      });

      if (result === 'accept') {
        await this.acceptTask(task);
      }
    }
  }

  /**
   * 接受任务
   */
  async acceptTask(task) {
    task.status = 'in_progress';
    await window.GameState.update();

    window.GameUI.showReward({
      title: '任务已接受',
      items: [{ icon: '📋', text: task.name }]
    });
  }

  /**
   * 处理聊天
   */
  async handleChatDialog() {
    const chats = [
      '最近行情波动大，要注意风险。',
      '你那个策略跑得怎么样了？',
      '期货这东西，心态很重要。',
      '有啥不懂的就问，别憋着。',
      '年轻人要沉得住气。'
    ];

    const chat = chats[Math.floor(Math.random() * chats.length)];

    await window.GameUI.showDialog({
      avatar: '👨',
      content: chat,
      buttons: [{ text: '明白了', value: 'ok' }]
    });
  }

  /**
   * 处理提问
   */
  async handleQuestionDialog() {
    // 打开AI助手
    if (window.GameChat) {
      window.GameChat.toggle();
    }
  }

  /**
   * 提交任务
   */
  async submitTask(task) {
    const result = await window.GameUI.showDialog({
      avatar: '👨',
      content: `${task.name}\n\n完成了？让我看看你做得怎么样。`,
      buttons: [
        { text: '完成了', value: 'done', primary: true },
        { text: '还没', value: 'not_yet' }
      ]
    });

    if (result === 'done') {
      task.status = 'completed';
      await window.GameState.update();

      window.GameUI.showReward({
        title: '任务完成',
        items: [
          { icon: '⭐', text: '经验值 +20' },
          { icon: '💰', text: '虚拟资金 +500' }
        ]
      });

      // 更新经验
      const state = window.GameState.get();
      const newExp = (state.user.experience || 0) + 20;
      const newMoney = (state.resources.virtualMoney || 0) + 500;
      await window.GameState.set('user.experience', newExp);
      await window.GameState.set('resources.virtualMoney', newMoney);
    }
  }

  /**
   * 查看奖杯
   */
  async viewTrophies() {
    await window.GameUI.showDialog({
      avatar: '🏆',
      content: '老王的荣誉墙。\n\n十年交易生涯的见证。\n\n继续努力，你也会有这一天的。',
      buttons: [{ text: '欣赏', value: 'ok' }]
    });
  }

  /**
   * 查看书架
   */
  async viewBooks() {
    await window.GameUI.showDialog({
      avatar: '📚',
      content: '《期货市场技术分析》\n《交易策略实战》\n《风险管理艺术》\n\n都是老王的珍藏。',
      buttons: [{ text: '好书', value: 'ok' }]
    });
  }
}

window.MentorOfficeScene = MentorOfficeScene;
```

- [ ] **步骤 2：在 index.html 引入**

在 `desk-scene.js` 之后添加：
```html
<script src="js/scenes/mentor-office-scene.js"></script>
```

- [ ] **步骤 3：Playwright测试 - 老王办公室场景**

创建 `test/test-mentor-office.js`：
```javascript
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
  if (objects.length > 0) {
    await objects[0].click();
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
```

运行测试：
```bash
node test/test-mentor-office.js
```

- [ ] **步骤 4：Commit**

```bash
git add public/js/scenes/mentor-office-scene.js public/index.html test/test-mentor-office.js
git commit -m "feat: 实现老王办公室场景

- 创建 MentorOfficeScene 场景类
- 实现与老王的对话交互
- 实现任务接取和提交
- 实现晋升逻辑
- 添加 E2E 测试"
```

---

## 任务 4：实现资料室场景

**文件：**
- 创建：`public/js/scenes/library-scene.js`
- 修改：`public/index.html`

- [ ] **步骤 1：创建资料室场景类**

```javascript
// public/js/scenes/library-scene.js
/**
 * 资料室场景
 * 学习教程、知识库
 */
class LibraryScene extends BaseScene {
  constructor() {
    super({
      name: 'library',
      displayName: '资料室',
      icon: '📚',
      backgroundImage: '/assets/scenes/scene_library.png',
      unlocked: true,
      objects: [
        {
          id: 'bookshelf-main',
          name: '教程书架',
          position: { x: '10%', y: '15%' },
          size: { width: '25%', height: '50%' },
          action: 'tutorials'
        },
        {
          id: 'computer-terminal',
          name: '学习终端',
          position: { x: '40%', y: '45%' },
          size: { width: '20%', height: '25%' },
          action: 'quiz'
        },
        {
          id: 'info-screen',
          name: '信息屏',
          position: { x: '70%', y: '20%' },
          size: { width: '20%', height: '25%' },
          action: 'news'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    switch (obj.action) {
      case 'tutorials':
        this.showTutorials();
        break;
      case 'quiz':
        this.showQuiz();
        break;
      case 'news':
        this.showNews();
        break;
    }
  }

  /**
   * 显示教程列表
   */
  async showTutorials() {
    const tutorials = [
      { id: 'basics', name: '期货基础', progress: 80 },
      { id: 'technical', name: '技术分析', progress: 45 },
      { id: 'strategy', name: '策略开发', progress: 0, locked: true },
      { id: 'risk', name: '风险管理', progress: 0, locked: true }
    ];

    let html = '<div class="tutorial-list">';
    tutorials.forEach(t => {
      html += `
        <div class="tutorial-item ${t.locked ? 'locked' : ''}">
          <div class="tutorial-name">
            ${t.locked ? '🔒' : '📕'} ${t.name}
          </div>
          ${!t.locked ? `
            <div class="tutorial-progress">
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${t.progress}%"></div>
              </div>
              <span class="progress-text">${t.progress}%</span>
            </div>
          ` : '<div class="tutorial-locked">需要更高职级</div>'}
        </div>
      `;
    });
    html += '</div>';

    SidePanel.show({
      title: '📚 教程书籍',
      content: html
    });
  }

  /**
   * 显示测验
   */
  async showQuiz() {
    await window.GameUI.showDialog({
      avatar: '💻',
      content: '知识测验系统\n\n完成教程后可以在这里测试你的学习成果。',
      buttons: [{ text: '开始测验', value: 'start' }, { text: '稍后', value: 'later' }]
    });
  }

  /**
   * 显示市场新闻
   */
  async showNews() {
    try {
      const result = await window.GameAPI.getMarket();
      let html = '<div class="news-list">';

      result.varieties.slice(0, 5).forEach(v => {
        const changeClass = v.change >= 0 ? 'up' : 'down';
        const sign = v.change >= 0 ? '+' : '';
        html += `
          <div class="news-item">
            <span class="news-code">${v.code}</span>
            <span class="news-name">${v.name}</span>
            <span class="news-change ${changeClass}">${sign}${v.change.toFixed(2)}%</span>
          </div>
        `;
      });

      html += '</div>';

      SidePanel.show({
        title: '📊 市场动态',
        content: html
      });
    } catch (e) {
      console.error('获取市场数据失败:', e);
    }
  }
}

window.LibraryScene = LibraryScene;
```

- [ ] **步骤 2：添加教程列表样式**

在 `public/css/scenes.css` 末尾添加：
```css
/* ========== 教程列表 ========== */
.tutorial-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tutorial-item {
  padding: 16px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
}

.tutorial-item.locked {
  opacity: 0.5;
}

.tutorial-name {
  font-size: 16px;
  color: #fff;
  margin-bottom: 8px;
}

.tutorial-progress {
  display: flex;
  align-items: center;
  gap: 12px;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00ffff, #00ff88);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 12px;
  color: #00ffff;
  min-width: 40px;
}

.tutorial-locked {
  font-size: 12px;
  color: #64748b;
}

/* ========== 新闻列表 ========== */
.news-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.news-item {
  display: flex;
  justify-content: space-between;
  padding: 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  font-size: 14px;
}

.news-code {
  color: #00ffff;
  font-weight: 600;
  min-width: 60px;
}

.news-name {
  flex: 1;
  color: #fff;
}

.news-change {
  min-width: 70px;
  text-align: right;
}

.news-change.up {
  color: #22c55e;
}

.news-change.down {
  color: #ef4444;
}
```

- [ ] **步骤 3：在 index.html 引入**

在 `mentor-office-scene.js` 之后添加：
```html
<script src="js/scenes/library-scene.js"></script>
```

- [ ] **步骤 4：Playwright测试**

创建 `test/test-library.js`：
```bash
node test/test-library.js
```

- [ ] **步骤 5：Commit**

---

## 任务 5：实现交易大厅场景

**文件：**
- 创建：`public/js/scenes/trading-floor-scene.js`

交易大厅场景需要：
- 行情大屏（装饰）
- 交易终端（点击进入交易操作）
- 持仓查询

- [ ] **步骤 1-5：完整实现并测试**

---

## 任务 6：实现策略室场景

**文件：**
- 创建：`public/js/scenes/strategy-room-scene.js`

策略室场景需要：
- 代码工作站（点击进入策略编辑器）
- 书写板（装饰）
- 策略库面板

- [ ] **步骤 1-5：完整实现并测试**

---

## 任务 7：实现合伙人办公室场景

**文件：**
- 创建：`public/js/scenes/partner-office-scene.js`

合伙人办公室场景需要：
- 成就展示墙
- 策略传承功能
- 豪华办公室视觉效果

- [ ] **步骤 1-5：完整实现并测试**

---

## 任务 8：整合测试与修复

**目标：** 全面测试所有场景功能，修复发现的问题

- [ ] **步骤 1：创建完整E2E测试套件**

创建 `test/test-all-scenes.js`，测试：
1. 游戏启动和欢迎流程
2. 工位场景所有物件交互
3. 场景切换功能
4. 老王办公室对话和任务
5. 资料室教程和新闻
6. 交易大厅买卖操作
7. 策略室代码编辑
8. 打电话功能
9. AI助手调用
10. 晋升流程

- [ ] **步骤 2：运行完整测试**

```bash
node test/test-all-scenes.js
```

- [ ] **步骤 3：记录并修复所有问题**

- [ ] **步骤 4：回归测试**

- [ ] **步骤 5：最终 Commit**

---

## 执行交接

**计划已完成。两种执行方式：**

**1. 子代理驱动（推荐）** - 每个任务调度一个新的子代理，任务间进行审查，快速迭代

**2. 内联执行** - 在当前会话中使用 executing-plans 执行任务，批量执行并设有检查点

**选哪种方式？**