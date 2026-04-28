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
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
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
        window.GameUI.showToast('老王的沙发很舒服，但现在不是休息的时候。');
        break;
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * 与老王对话
   */
  async talkToMentor() {
    await this.showMenu();
  }

  /**
   * 显示对话菜单
   */
  async showMenu() {
    const options = [
      { text: '📋 任务相关', value: 'task' },
      { text: '💬 随便聊聊', value: 'chat' },
      { text: '❓ 请教问题', value: 'question' },
      { text: '🏆 晋升说明', value: 'promote' },
      { text: '🚪 离开', value: 'leave' }
    ];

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
   * 处理晋升说明
   */
  async handlePromotion() {
    const state = window.GameState?.get?.() || {};
    const position = state.user?.position || 'apprentice';
    const completed = new Set(state.tasks?.completed || []);
    const currentQuestId = state.tasks?.current || null;
    const available = new Set(state.tasks?.available || []);

    if (position === 'partner') {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '你已经是合伙人了。\n\n接下来重点是稳定收益和团队管理。',
        buttons: [{ text: '明白', value: 'ok' }]
      });
      return;
    }

    const questsByStage = await this.loadQuestCatalog();
    const stageQuests = questsByStage[position] || [];
    const graduationQuest = stageQuests.find((quest) => quest.isGraduation);

    if (!graduationQuest) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '当前阶段还没有配置晋升考核任务。',
        buttons: [{ text: '知道了', value: 'ok' }]
      });
      return;
    }

    if (completed.has(graduationQuest.id)) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: `你的晋升考核【${graduationQuest.name}】已经通过。\n\n职位会在任务结算后自动更新。`,
        buttons: [{ text: '了解', value: 'ok' }]
      });
      return;
    }

    if (currentQuestId === graduationQuest.id) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: `你正在进行晋升考核【${graduationQuest.name}】。\n\n去把它做完，结果会自动记录。`,
        buttons: [{ text: '继续考核', value: 'ok' }]
      });
      return;
    }

    if (available.has(graduationQuest.id)) {
      const result = await window.GameUI.showDialog({
        avatar: '👨',
        content: `你已满足条件，可以开始晋升考核：\n\n【${graduationQuest.name}】`,
        buttons: [
          { text: '开始考核', value: 'start', primary: true },
          { text: '稍后再说', value: 'later' }
        ]
      });

      if (result === 'start') {
        await this.startQuest(graduationQuest.id);
      }
      return;
    }

    await window.GameUI.showDialog({
      avatar: '👨',
      content: `晋升是自动流程。\n\n先完成本阶段任务，等考核任务【${graduationQuest.name}】解锁后再来找我。`,
      buttons: [{ text: '好', value: 'ok' }]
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
      'leader': '团队负责人',
      'team_leader': '团队负责人',
      'partner': '合伙人'
    };
    return names[position] || position;
  }

  /**
   * 处理任务对话
   */
  async handleTaskDialog() {
    const state = window.GameState?.get?.() || {};
    const currentQuestId = state.tasks?.current || null;
    const availableQuestIds = Array.isArray(state.tasks?.available) ? state.tasks.available : [];
    const questsByStage = await this.loadQuestCatalog();

    if (currentQuestId) {
      const currentQuest = this.getQuestById(questsByStage, currentQuestId) || {
        id: currentQuestId,
        name: currentQuestId,
        description: '任务进行中'
      };
      const result = await window.GameUI.showDialog({
        avatar: '👨',
        content: `你手上已有进行中的任务：\n\n【${currentQuest.name}】\n\n先把这件事做完。`,
        buttons: [
          { text: '继续任务', value: 'continue', primary: true },
          { text: '稍后', value: 'later' }
        ]
      });

      if (result === 'continue') {
        await this.startQuest(currentQuest.id);
      }
      return;
    }

    if (availableQuestIds.length === 0) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '暂时没有新任务给你。\n\n把手头的事做好，别急。',
        buttons: [{ text: '好的', value: 'ok' }]
      });
      return;
    }

    const nextQuestId = availableQuestIds[0];
    const nextQuest = this.getQuestById(questsByStage, nextQuestId) || {
      id: nextQuestId,
      name: nextQuestId,
      description: ''
    };

    const result = await window.GameUI.showDialog({
      avatar: '👨',
      content: `有个任务给你：\n\n${nextQuest.name}\n\n${nextQuest.description || ''}`,
      buttons: [
        { text: '接受', value: 'accept', primary: true },
        { text: '先不急', value: 'later' }
      ]
    });

    if (result === 'accept') {
      await this.startQuest(nextQuest.id);
    }
  }

  /**
   * 开始任务并跳转到对应面板
   */
  async startQuest(questId) {
    try {
      const response = await fetch(`/api/quest/${questId}/start`, {
        method: 'POST',
        credentials: 'include'
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        window.GameUI.showToast(data?.error || '开始任务失败');
        return;
      }

      await window.GameState.reload();

      const quest = data?.data?.quest || null;
      if (!quest) {
        window.GameUI.showToast('任务数据缺失，请重试');
        return;
      }

      if (quest.type === 'quiz' && window.QuizPanel) {
        window.QuizPanel.start(quest);
      } else if (quest.scenes?.length && window.SceneManager) {
        window.SceneManager.switchTo(quest.scenes[0].id);
      } else if (window.TaskPanel && typeof window.TaskPanel.show === 'function') {
        window.TaskPanel.show(quest);
      } else {
        window.GameUI.showToast('任务面板未加载');
      }
    } catch (error) {
      console.error('开始任务失败:', error);
      window.GameUI.showToast('开始任务失败');
    }
  }

  async loadQuestCatalog() {
    try {
      const response = await fetch('/api/quest', { credentials: 'include' });
      const result = await response.json();
      return result?.success ? (result.data || {}) : {};
    } catch (error) {
      console.error('加载任务列表失败:', error);
      return {};
    }
  }

  getQuestById(questsByStage, questId) {
    for (const quests of Object.values(questsByStage || {})) {
      if (!Array.isArray(quests)) continue;
      const found = quests.find((quest) => quest.id === questId);
      if (found) return found;
    }
    return null;
  }

  /**
   * 处理聊天
   */
  async handleChatDialog() {
    try {
      const res = await fetch('/api/chat/npc/dynamic?npcId=mentor');
      const result = await res.json();
      if (result.success) {
        await window.GameUI.showDialog({
          avatar: result.data.avatar,
          content: result.data.content,
          buttons: [{ text: '明白了', value: 'ok' }]
        });
        return;
      }
    } catch (e) {
      console.error('获取动态聊天失败', e);
    }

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
      if (typeof window.GameChat.toggle === 'function') {
        window.GameChat.toggle();
      } else if (window.GameChat.isOpen) {
        window.GameChat.closeAssistant();
      } else {
        window.GameChat.openAssistant();
      }
    } else {
      window.GameUI.showToast('AI助手尚未加载');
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
