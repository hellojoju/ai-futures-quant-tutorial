/**
 * 交易所大厅场景
 * quest_1 "认识期货市场" 第一站
 */
class ExchangeScene extends BaseScene {
  constructor() {
    super({
      name: 'exchange',
      displayName: '交易所大厅',
      icon: '🏛️',
      backgroundImage: '/assets/scenes/scene_trading_floor.png',
      unlocked: true,
      objects: [
        {
          id: 'shanghai-futures',
          name: '上期所',
          position: { x: '15%', y: '30%' },
          size: { width: '18%', height: '15%' },
          description: '上海期货交易所：国内最大的有色金属、贵金属、黑色金属和能源化工交易中心。螺纹钢、铜、原油等都在这里交易。'
        },
        {
          id: 'dalian-commodity',
          name: '大商所',
          position: { x: '45%', y: '30%' },
          size: { width: '18%', height: '15%' },
          description: '大连商品交易所：以农产品和化工品为主。铁矿石、大豆、玉米、塑料等是这里的明星品种。'
        },
        {
          id: 'zhengzhou-commodity',
          name: '郑商所',
          position: { x: '75%', y: '30%' },
          size: { width: '18%', height: '15%' },
          description: '郑州商品交易所：主要交易棉花、白糖、苹果、玻璃、纯碱等农产品和非金属建材。'
        }
      ]
    });
    this.sceneId = 'exchange';
    this.questData = null;
    this.sceneConfig = null;
    this.choicePanel = null;
    this.hasExplored = new Set();
  }

  async onObjectClick(obj) {
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
      if (obj.description) {
        await window.GameUI.showDialog({
          avatar: '🏛️',
          content: obj.description,
          buttons: [{ text: '了解', value: 'ok', primary: true }]
        });
      } else if (obj.choiceIndex !== undefined) {
        await this.handleChoice(obj.choiceIndex);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  async loadSceneData() {
    try {
      const response = await fetch('/api/quest/quest_1', { credentials: 'include' });
      const result = await response.json();
      if (result.success && result.data) {
        this.questData = result.data;
        this.sceneConfig = result.data.scenes?.find(s => s.id === this.sceneId);
        return true;
      }
    } catch (e) {
      console.error('加载任务数据失败:', e);
    }
    return false;
  }

  showChoicePanel() {
    if (!this.sceneConfig) return;

    // 移除旧面板
    if (this.choicePanel) {
      this.choicePanel.remove();
    }

    const panel = document.createElement('div');
    panel.className = 'quest-scene-panel';
    panel.style.cssText = `
      position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.85); border: 1px solid rgba(0, 212, 255, 0.3);
      border-radius: 12px; padding: 20px; width: 90%; max-width: 600px;
      z-index: 100;
    `;

    // 老王对话
    const mentorText = document.createElement('div');
    mentorText.style.cssText = 'color: #e0e0e0; font-size: 14px; margin-bottom: 16px; line-height: 1.6;';
    mentorText.innerHTML = `<span style="font-size:20px; margin-right: 8px;">👨</span>${this.sceneConfig.mentorLine}`;
    panel.appendChild(mentorText);

    // 选项按钮
    const btnContainer = document.createElement('div');
    btnContainer.style.cssText = 'display: flex; flex-direction: column; gap: 8px;';

    this.sceneConfig.choices.forEach((choice, index) => {
      const btn = document.createElement('button');
      const explored = this.hasExplored.has(index);
      btn.style.cssText = `
        background: ${explored ? 'rgba(255,255,255,0.05)' : 'rgba(0, 212, 255, 0.15)'};
        border: 1px solid ${explored ? 'rgba(255,255,255,0.1)' : 'rgba(0, 212, 255, 0.4)'};
        color: ${explored ? '#666' : '#fff'}; padding: 12px 16px; border-radius: 8px;
        cursor: pointer; font-size: 14px; text-align: left;
        transition: all 0.2s;
      `;
      btn.textContent = (explored ? '✓ ' : '') + choice.text;
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.handleChoice(index); });
      btnContainer.appendChild(btn);
    });

    panel.appendChild(btnContainer);
    if (this.container) {
      this.container.appendChild(panel);
    }
    this.choicePanel = panel;
  }

  async handleChoice(choiceIndex) {
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
      if (!this.sceneConfig) {
        if (window.GameUI) window.GameUI.showToast('场景数据加载中...');
        const loaded = await this.loadSceneData();
        if (!loaded || !this.sceneConfig) {
          if (window.GameUI) window.GameUI.showToast('场景数据加载失败，请刷新页面重试');
          return;
        }
        this.showChoicePanel();
      }
      if (!this.sceneConfig.choices[choiceIndex]) return;

    const choice = this.sceneConfig.choices[choiceIndex];
    this.hasExplored.add(choiceIndex);

    await window.GameUI.showDialog({
      avatar: '👨',
      content: choice.response,
      buttons: [{ text: '继续', value: 'ok', primary: true }]
    });

    if (choice.nextScene) {
      window.SceneManager.switchTo(choice.nextScene);
    } else if (choice.endScene) {
      this.endQuestFlow();
    } else {
      // 刷新面板，标记已探索
      this.showChoicePanel();
    }
    } finally {
      this.isProcessing = false;
    }
  }

  async endQuestFlow() {
    const outro = this.questData?.mentor?.outro || '任务完成！';
    await window.GameUI.showDialog({
      avatar: '👨',
      content: outro,
      buttons: [{ text: '回到工位', value: 'ok', primary: true }]
    });
    window.SceneManager.switchTo('desk');
  }

  async onEnter() {
    const loaded = await this.loadSceneData();
    if (!loaded) return;

    this.showChoicePanel();
  }

  onLeave() {
    if (this.choicePanel) {
      this.choicePanel.remove();
      this.choicePanel = null;
    }
  }
}

window.ExchangeScene = ExchangeScene;
