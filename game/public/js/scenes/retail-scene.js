/**
 * 散户区场景
 * quest_1 "认识期货市场" 终点站
 */
class RetailScene extends BaseScene {
  constructor() {
    super({
      name: 'retail',
      displayName: '散户区',
      icon: '👥',
      backgroundImage: '/assets/scenes/scene_trading_floor.png',
      unlocked: true,
      objects: [
        {
          id: 'profit-trader',
          name: '赚钱的',
          position: { x: '20%', y: '35%' },
          size: { width: '20%', height: '18%' },
          choiceIndex: 0
        },
        {
          id: 'loss-trader',
          name: '亏钱的',
          position: { x: '50%', y: '35%' },
          size: { width: '20%', height: '18%' },
          choiceIndex: 1
        },
        {
          id: 'exit-door',
          name: '离开',
          position: { x: '80%', y: '60%' },
          size: { width: '12%', height: '15%' },
          choiceIndex: 2
        }
      ]
    });
    this.sceneId = 'retail';
    this.questData = null;
    this.sceneConfig = null;
    this.choicePanel = null;
    this.hasExplored = new Set();
  }

  async onObjectClick(obj) {
    try {
      if (this.sceneConfig) {
        await this.handleChoice(obj.choiceIndex);
        return;
      }

      if (this.isProcessing) return;
      this.isProcessing = true;

      if (!this.questData) {
        if (window.GameUI) window.GameUI.showToast('场景数据加载中...');
        const loaded = await this.loadSceneData();
        if (loaded && this.sceneConfig) {
          this.showChoicePanel();
          await this.handleChoice(obj.choiceIndex);
          return;
        }
      }

      if (obj.id === 'exit-door') {
        window.SceneManager.switchTo('desk');
        return;
      }

      const npcId = obj.id;
      try {
        const res = await fetch(`/api/chat/npc/dynamic?npcId=${npcId}`, { credentials: 'include' });
        const result = await res.json();
        if (result.success) {
          await window.GameUI.showDialog({
            avatar: result.data.avatar,
            content: result.data.content,
            buttons: [{ text: '好的', value: 'ok' }]
          });
        } else {
          if (window.GameUI) window.GameUI.showToast('对话服务暂不可用');
        }
      } catch (e) {
        console.error('获取动态聊天失败', e);
        if (window.GameUI) window.GameUI.showToast('对话服务暂不可用');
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
      if (!this.sceneConfig || !this.sceneConfig.choices[choiceIndex]) return;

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

    // 标记任务完成
    try {
      await fetch('/api/quest/quest_1/submit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: { exchange: true, broker: true, hedger: true, retail: true },
          score: 100,
          grade: 'A',
          evaluation: '完成期货市场认知之旅'
        })
      });
    } catch (e) {
      console.error('提交任务失败:', e);
    }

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

window.RetailScene = RetailScene;
