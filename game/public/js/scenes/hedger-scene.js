/**
 * 大户室场景
 * quest_1 "认识期货市场" 第三站
 */
class HedgerScene extends BaseScene {
  constructor() {
    super({
      name: 'hedger',
      displayName: '大户室',
      icon: '💼',
      backgroundImage: '/assets/scenes/scene_office_mentor.png',
      unlocked: true,
      objects: [
        {
          id: 'steel-mill',
          name: '钢厂代表',
          position: { x: '25%', y: '45%' },
          size: { width: '15%', height: '25%' },
          description: '大型钢厂的采购代表。他们通过在期货市场卖出螺纹钢合约，锁定未来的销售利润，对冲钢价下跌风险。'
        },
        {
          id: 'copper-mine',
          name: '铜矿代表',
          position: { x: '50%', y: '45%' },
          size: { width: '15%', height: '25%' },
          description: '跨国铜矿企业的套保团队。铜价的剧烈波动直接影响企业营收，他们是套期保值的重度参与者。'
        },
        {
          id: 'farmer',
          name: '粮油贸易商',
          position: { x: '75%', y: '45%' },
          size: { width: '15%', height: '25%' },
          description: '大型粮油企业代表。他们通常在买入大豆现货的同时卖出豆油豆粕期货，锁定压榨利润（Crush Margin）。'
        }
      ]
    });
    this.sceneId = 'hedger';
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
          avatar: '🏭',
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

    const mentorText = document.createElement('div');
    mentorText.style.cssText = 'color: #e0e0e0; font-size: 14px; margin-bottom: 16px; line-height: 1.6;';
    mentorText.innerHTML = `<span style="font-size:20px; margin-right: 8px;">👨</span>${this.sceneConfig.mentorLine}`;
    panel.appendChild(mentorText);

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
      btn.addEventListener('click', () => this.handleChoice(index));
      btnContainer.appendChild(btn);
    });

    // 全部探索完后，显示"继续"按钮
    if (this.hasExplored.size >= this.sceneConfig.choices.length) {
      const continueBtn = document.createElement('button');
      continueBtn.style.cssText = `
        background: linear-gradient(135deg, #00d4ff, #0099cc);
        color: #fff; border: none; padding: 12px 16px; border-radius: 8px;
        cursor: pointer; font-size: 14px; font-weight: bold; margin-top: 8px;
        width: 100%;
      `;
      continueBtn.textContent = '→ 继续前进';
      continueBtn.addEventListener('click', () => {
        const retailScene = this.questData.scenes?.find(s => s.id === 'retail');
        if (retailScene) {
          window.SceneManager.switchTo('retail');
        }
      });
      btnContainer.appendChild(continueBtn);
    }

    panel.appendChild(btnContainer);
    this.container.appendChild(panel);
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

window.HedgerScene = HedgerScene;
