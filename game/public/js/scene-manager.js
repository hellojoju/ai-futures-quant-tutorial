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
    if (window.DeskScene) {
      this.register('desk', new DeskScene());
    }

    // 老王办公室
    if (window.MentorOfficeScene) {
      this.register('mentor-office', new MentorOfficeScene());
    }

    // 资料室
    if (window.LibraryScene) {
      this.register('library', new LibraryScene());
    }

    // 交易大厅
    if (window.TradingFloorScene) {
      this.register('trading-floor', new TradingFloorScene());
    }

    // 策略室
    if (window.StrategyRoomScene) {
      this.register('strategy-room', new StrategyRoomScene());
    }

    // 合伙人办公室
    if (window.PartnerOfficeScene) {
      this.register('partner-office', new PartnerOfficeScene());
    }

    // ===== quest_1 场景 =====
    // 交易所大厅
    if (window.ExchangeScene) {
      this.register('exchange', new ExchangeScene());
    }

    // 期货公司柜台
    if (window.BrokerScene) {
      this.register('broker', new BrokerScene());
    }

    // 大户室
    if (window.HedgerScene) {
      this.register('hedger', new HedgerScene());
    }

    // 散户区
    if (window.RetailScene) {
      this.register('retail', new RetailScene());
    }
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
    const state = window.GameState?.get?.() || {};
    const position = state.user?.position || 'apprentice';
    const currentQuest = state.tasks?.current || null;
    const completed = new Set(state.tasks?.completed || []);
    const ranks = {
      apprentice: 0,
      trader: 1,
      strategist: 2,
      leader: 3,
      partner: 4
    };
    const atLeast = (requiredPosition) => (ranks[position] || 0) >= (ranks[requiredPosition] || 0);

    switch (sceneName) {
      case 'desk':
      case 'mentor-office':
      case 'library':
        return true;
      case 'trading-floor':
        return atLeast('trader');
      case 'strategy-room':
        return atLeast('strategist');
      case 'partner-office':
        return atLeast('partner');
      case 'exchange':
      case 'broker':
      case 'hedger':
      case 'retail':
        return currentQuest === 'quest_1' || completed.has('quest_1');
      default:
        return false;
    }
  },

  /**
   * 解锁场景
   */
  unlock(sceneName) {
    // 场景解锁已由职位/任务状态实时推导，这里保留兼容入口。
    return this.isUnlocked(sceneName);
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

      if (!isCurrent) {
        item.addEventListener('click', () => {
          if (isUnlocked) {
            this.switchTo(name);
            this.hideSceneSelector();
          } else {
            this.showLockedMessage(scene);
          }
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
