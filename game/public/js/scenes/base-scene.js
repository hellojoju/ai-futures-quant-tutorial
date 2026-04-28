/**
 * 场景基类
 * 所有场景继承此类
 */
class BaseScene {
  constructor(config) {
    this.name = config.name;
    this.displayName = config.displayName || config.name;
    this.icon = config.icon || '🏠';
    this.backgroundImage = config.backgroundImage;
    this.objects = config.objects || [];
    this.unlocked = config.unlocked || false;
    this.unlockCondition = config.unlockCondition || null;
    this.container = null;
    this.objectPanel = null;
  }

  /**
   * 渲染场景
   */
  render(container) {
    this.container = container;
    this.container.innerHTML = '';
    this.container.className = 'scene-container';
    this.objectPanel = null;

    // 渲染背景
    this.renderBackground();

    // 渲染可交互物件
    this.renderObjects();

    // 渲染统一交互卡片
    this.renderObjectPanel();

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
    console.log('[BaseScene] 创建物件:', obj.id, obj.action);
    const el = document.createElement('div');
    el.className = 'scene-object';
    el.id = `object-${obj.id}`;
    el.dataset.objectId = obj.id;
    el.setAttribute('aria-label', obj.name || obj.id);
    el.style.cssText = `
      position: absolute;
      left: ${obj.position.x};
      top: ${obj.position.y};
      width: ${obj.size.width};
      height: ${obj.size.height};
      pointer-events: none;
    `;

    return el;
  }

  /**
   * 渲染左侧可交互物件卡片
   */
  renderObjectPanel() {
    if (!this.objects.length) return;

    const panel = document.createElement('aside');
    panel.className = 'scene-object-panel';
    panel.innerHTML = `
      <div class="scene-object-panel-title">可交互物件</div>
      <div class="scene-object-panel-subtitle">${this.displayName}</div>
      <div class="scene-object-card-list"></div>
    `;

    const list = panel.querySelector('.scene-object-card-list');

    this.objects.forEach((obj) => {
      const card = this.createObjectCard(obj);
      list.appendChild(card);
    });

    this.objectPanel = panel;
    this.container.appendChild(panel);
  }

  /**
   * 创建物件卡片按钮
   */
  createObjectCard(obj) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'scene-object-card';
    card.dataset.objectId = obj.id;
    card.innerHTML = `
      <span class="scene-object-card-icon">${this.getObjectIcon(obj)}</span>
      <span class="scene-object-card-name">${obj.name || obj.id}</span>
    `;

    card.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onObjectClick(obj);
    });

    return card;
  }

  /**
   * 获取物件图标
   */
  getObjectIcon(obj) {
    if (obj.icon) return obj.icon;
    const iconByAction = {
      trading: '💻',
      trade: '📈',
      market: '📊',
      positions: '📌',
      questBoard: '📋',
      tasks: '🧾',
      intel: '🛰️',
      phone: '📱',
      chat: '💬',
      talk: '🗣️',
      tutorials: '📚',
      quiz: '🧠',
      news: '📰',
      editor: '🧑‍💻',
      notes: '📝',
      strategies: '🗂️',
      achievements: '🏆',
      overview: '🧭',
      view: '👀'
    };
    return iconByAction[obj.action] || '🔹';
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
