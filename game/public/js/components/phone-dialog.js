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
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.isProcessing) return;
        const action = btn.dataset.action;
        this.handleAction(action);
      });
    });

    // 点击遮罩关闭
    overlay.addEventListener('click', (e) => {
      e.stopPropagation();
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
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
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
    } finally {
      this.isProcessing = false;
    }
  },

  async handleChat() {
    try {
      const res = await fetch('/api/chat/npc/dynamic?npcId=mentor', { credentials: 'include' });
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

    // 兜底逻辑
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
    const state = window.GameState?.get?.() || {};
    const currentQuestId = state.tasks?.current || null;

    if (!currentQuestId) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '你目前没有进行中的任务。\n\n来我办公室，我给你安排点活儿。',
        buttons: [{ text: '好的', value: 'ok' }]
      });
    } else {
      const questName = await this.resolveQuestName(currentQuestId);
      await window.GameUI.showDialog({
        avatar: '👨',
        content: `你正在做：${questName}\n\n继续加油！有问题随时问我。`,
        buttons: [{ text: '明白', value: 'ok' }]
      });
    }
  },

  async resolveQuestName(questId) {
    try {
      const response = await fetch('/api/quest', { credentials: 'include' });
      const result = await response.json();
      if (!result?.success) return questId;
      const groups = Object.values(result.data || {});
      for (const quests of groups) {
        if (!Array.isArray(quests)) continue;
        const found = quests.find((quest) => quest.id === questId);
        if (found?.name) return found.name;
      }
    } catch (error) {
      console.error('读取任务名称失败:', error);
    }
    return questId;
  },

  handleQuestion() {
    // 打开AI助手
    if (window.GameChat) {
      if (typeof window.GameChat.toggle === 'function') {
        window.GameChat.toggle();
      } else if (window.GameChat.isOpen) {
        window.GameChat.closeAssistant();
      } else {
        window.GameChat.openAssistant();
      }
    }
  }
};
