/**
 * UI 组件模块
 * 提供界面渲染和交互
 */

window.GameUI = {
  currentView: 'home',

  // ========== Toast 提示 ==========
  showToast(message, duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'toast-message';
    toast.textContent = message;
    Object.assign(toast.style, {
      position: 'fixed',
      top: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'rgba(0,0,0,0.8)',
      color: '#fff',
      padding: '10px 20px',
      borderRadius: '4px',
      zIndex: '10000',
      transition: 'opacity 0.3s ease',
      pointerEvents: 'none'
    });

    document.body.appendChild(toast);
    
    // 强制回流以触发动画
    toast.offsetHeight;
    toast.style.opacity = '1';

    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // ========== 行情开关逻辑 ==========

  async initMarketFeedStatus() {
    try {
      if (!window.GameAPI || !window.GameAPI.getMarketFeedStatus) return;
      const res = await window.GameAPI.getMarketFeedStatus();
      this.updateMarketFeedBtnUI(res.status === 'running');
    } catch (e) {
      console.error('获取行情服务状态失败', e);
    }
  },

  updateMarketFeedBtnUI(isRunning) {
    const textEl = document.getElementById('market-feed-status-text');
    const btnEl = document.getElementById('market-feed-btn');
    if (textEl && btnEl) {
      textEl.textContent = isRunning ? '行情: 运行中' : '行情: 已暂停';
      textEl.style.color = isRunning ? '#4caf50' : '#f44336';
      btnEl.style.borderColor = isRunning ? 'rgba(76, 175, 80, 0.5)' : 'rgba(244, 67, 54, 0.5)';
    }
  },

  async handleToggleMarketFeed() {
    try {
      const res = await window.GameAPI.getMarketFeedStatus();
      const action = res.status === 'running' ? 'stop' : 'start';
      
      const toggleRes = await window.GameAPI.toggleMarketFeed(action);
      this.updateMarketFeedBtnUI(toggleRes.status === 'running');
      this.showToast(`行情抓取已${toggleRes.status === 'running' ? '启动' : '暂停'}`);
    } catch (e) {
      this.showToast('操作行情服务失败');
      console.error(e);
    }
  },

  // ========== 对话框组件 ==========

  showDialog(options) {
    const { avatar = '👤', content = '', buttons = [] } = options;

    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';

    const box = document.createElement('div');
    box.className = 'dialog-box';

    const avatarEl = document.createElement('div');
    avatarEl.className = 'dialog-avatar';
    avatarEl.textContent = avatar;
    box.appendChild(avatarEl);

    const contentEl = document.createElement('div');
    contentEl.className = 'dialog-content';
    box.appendChild(contentEl);

    this._animateText(contentEl, content);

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
      overlay.appendChild(box);
      document.body.appendChild(overlay);
    });
  },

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
    }, 40);
  },

  showReward(rewards) {
    const { title = '获得奖励', items = [] } = rewards;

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
    items.forEach((item, i) => {
      const itemEl = document.createElement('div');
      itemEl.className = 'reward-item';
      itemEl.style.setProperty('--i', i);
      itemEl.innerHTML = `<span class="reward-icon">${item.icon}</span> ${item.text}`;
      listEl.appendChild(itemEl);
    });
    box.appendChild(listEl);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'dialog-btn primary';
    closeBtn.textContent = '继续';
    closeBtn.onclick = () => overlay.remove();
    box.appendChild(closeBtn);

    overlay.appendChild(box);
    document.body.appendChild(overlay);
  },

  // ========== 导航 ==========

  renderNav(container) {
    const navItems = [
      { id: 'home', icon: '🏠', name: '首页' },
      { id: 'skills', icon: '🌟', name: '技能树' },
      { id: 'growth', icon: '🏆', name: '成长墙' },
      { id: 'market', icon: '📊', name: '市场' },
      { id: 'strategies', icon: '📝', name: '策略' }
    ];

    const nav = document.createElement('nav');
    nav.className = 'nav-bar';

    navItems.forEach(item => {
      const btn = document.createElement('button');
      btn.className = `nav-item ${this.currentView === item.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="icon">${item.icon}</span><span>${item.name}</span>`;
      btn.onclick = () => this.switchView(item.id);
      nav.appendChild(btn);
    });

    container.appendChild(nav);
  },

  switchView(viewId) {
    this.currentView = viewId;
    window.Game.renderContent();
  },

  // ========== 头部 ==========

  renderHeader(container) {
    if (!container) return;

    // 清除旧的 header
    const oldHeader = container.querySelector('.game-header');
    if (oldHeader) oldHeader.remove();

    const state = window.GameState.get();
    const position = window.GameState.getPosition();

    const header = document.createElement('header');
    header.className = 'game-header';
    header.innerHTML = `
      <div class="user-info">
        <div class="user-avatar">${position.icon}</div>
        <div class="user-details">
          <h2>${state.user.name}</h2>
          <div class="user-position">
            <span class="user-level">Lv.${state.user.level}</span>
            <span>${position.displayName}</span>
          </div>
        </div>
      </div>
      <div class="header-right">
        <div class="user-resources">
          <div class="resource-item">
            <span class="resource-icon">💰</span>
            <div>
              <div class="resource-value">¥${state.resources.virtualMoney.toLocaleString()}</div>
              <div class="resource-label">虚拟资金</div>
            </div>
          </div>
          <div class="resource-item">
            <span class="resource-icon">⭐</span>
            <div>
              <div class="resource-value">${state.user.experience}</div>
              <div class="resource-label">经验值</div>
            </div>
          </div>
        </div>
        <button class="ai-btn" id="run-btn" onclick="window.RunPanel && window.RunPanel.show()" style="margin-right: 10px; width: 120px;">
          <span class="icon">🎮</span>
          <span>Run挑战</span>
        </button>
        <button class="ai-btn" id="guide-btn" onclick="window.OnboardingTour && window.OnboardingTour.start({ force: true })" style="margin-right: 10px; width: 120px;">
          <span class="icon">🧭</span>
          <span>新手指引</span>
        </button>
        <!-- 行情抓取开关按钮 -->
        <button class="ai-btn" id="market-feed-btn" onclick="window.GameUI.handleToggleMarketFeed()" style="margin-right: 10px; width: 120px;">
          <span class="icon">📡</span>
          <span id="market-feed-status-text">行情: 获取中...</span>
        </button>

        <button class="ai-btn" id="ai-btn" onclick="window.GameChat.openAssistant()">
          <span class="icon">🤖</span>
          <span>AI助手</span>
        </button>
      </div>
    `;

    container.appendChild(header);

    // 渲染完毕后初始化行情开关状态
    setTimeout(() => this.initMarketFeedStatus(), 100);
  },

  // ========== 首页 ==========

  async renderHome(container) {
    const main = document.createElement('div');
    main.className = 'main-content';

    const leftColumn = document.createElement('div');
    leftColumn.className = 'left-column';

    await this.renderTasksCard(leftColumn);
    this.renderRunChallengeCard(leftColumn);
    this.renderMentorMessage(leftColumn);

    main.appendChild(leftColumn);

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';

    this.renderSkillPreview(sidebar);
    await this.renderMarketPreview(sidebar);
    await this.renderSideQuests(sidebar);

    main.appendChild(sidebar);
    container.appendChild(main);
  },

  renderRunChallengeCard(container) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">🎮 Run 挑战（短局）</h3>
        <span class="card-badge hot">每关选牌</span>
      </div>
      <div style="color: var(--text-muted); font-size: 13px; line-height: 1.5; margin-bottom: 12px;">
        3-5 关快速刷分。每关结算后三选一构筑，主打风控(B2)并兼顾趋势(B3)。
      </div>
      <button class="task-action" id="run-challenge-btn" style="width: 100%;">开始挑战</button>
    `;

    const btn = card.querySelector('#run-challenge-btn');
    btn.onclick = () => {
      if (window.RunPanel && typeof window.RunPanel.show === 'function') {
        window.RunPanel.show();
      } else {
        window.GameUI.showToast('Run 面板未加载');
      }
    };

    container.appendChild(card);
  },

  async renderTasksCard(container) {
    const state = window.GameState.get();
    const currentQuestId = state.tasks?.current || null;
    const completedIds = state.tasks?.completed || [];
    const availableIds = new Set(state.tasks?.available || []);
    let tasks = [];
    try {
      const result = await fetch('/api/quest', { credentials: 'include' });
      const json = await result.json();
      const position = state.user.position;
      tasks = (json.data?.[position] || []).slice(0, 4);
    } catch (e) {
      console.error('获取任务失败:', e);
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">📋 当前任务</h3>
        <span class="card-badge">${completedIds.length}/${tasks.length} 已完成</span>
      </div>
      <div class="task-list" id="task-list"></div>
    `;

    container.appendChild(card);

    const taskList = card.querySelector('.task-list');
    tasks.forEach((task) => {
      const isCompleted = completedIds.includes(task.id);
      const isCurrent = currentQuestId === task.id;
      const isUnlocked = availableIds.has(task.id) || isCurrent || isCompleted;
      const isLocked = !isUnlocked;

      const taskEl = document.createElement('div');
      taskEl.className = `task-item ${isCompleted ? 'completed' : ''} ${isLocked ? 'locked' : ''} ${isCurrent ? 'in-progress' : ''}`;
      taskEl.innerHTML = `
        <div class="task-icon ${isCompleted ? 'completed' : ''} ${isLocked ? 'locked' : ''}">
          ${isCompleted ? '✓' : isLocked ? '🔒' : isCurrent ? '⏳' : '📜'}
        </div>
        <div class="task-info">
          <div class="task-name">${task.name}</div>
          <div class="task-desc">${task.description || ''}</div>
        </div>
        ${!isLocked && !isCompleted ? `<button class="task-action" data-task-id="${task.id}">${isCurrent ? '继续' : '开始'}</button>` : ''}
        ${isCompleted ? '<span style="color: var(--accent-primary); font-weight: 600;">✓ 已完成</span>' : ''}
      `;

      if (!isLocked && !isCompleted) {
        const btn = taskEl.querySelector('.task-action');
        btn.onclick = () => this.startTask(task);
      }

      taskList.appendChild(taskEl);
    });
  },

  async startTask(task) {
    const result = await this.showDialog({
      avatar: '👨',
      content: `任务【${task.name}】即将开始。\n\n${task.description || ''}\n\n准备好了吗？`,
      buttons: [
        { text: '开始任务', value: 'start', primary: true },
        { text: '取消', value: 'cancel' }
      ]
    });

    if (result === 'start') {
      try {
        const response = await fetch(`/api/quest/${task.id}/start`, {
          method: 'POST',
          credentials: 'include'
        });
        const data = await response.json();
        if (!data.success) {
          this.showToast(data.error || '开始任务失败');
          return;
        }

        await window.GameState.reload();

        if (task.type === 'quiz' && window.QuizPanel) {
          window.QuizPanel.start(data.data.quest);
        } else if (task.scenes?.length && window.SceneManager) {
          window.SceneManager.switchTo(task.scenes[0].id);
        } else if (window.TaskPanel && typeof window.TaskPanel.show === 'function') {
          window.TaskPanel.show(data.data.quest);
        } else {
          this.showToast('任务面板未加载');
        }
      } catch (error) {
        console.error('开始任务失败:', error);
        this.showToast('开始任务失败');
      }
    }
  },

  async completeTask(task) {
    const taskName = task?.name || '当前任务';
    await this.showDialog({
      avatar: '👨',
      content: `【${taskName}】的完成结算已迁移到任务面板。\n\n请在任务流程内提交答案，系统会自动发放奖励并更新进度。`,
      buttons: [{ text: '知道了', value: 'ok', primary: true }]
    });

    if (window.GameState?.reload) {
      await window.GameState.reload();
    }
  },

  renderMentorMessage(container) {
    const messages = [
      '期货这东西，亏钱容易赚钱难。但你既然来了，我就教你几招。',
      '记住，止损就像刹车，没刹车的车你敢开？',
      '别追涨杀跌，那是给韭菜准备的剧本。',
      '策略再好，心态崩了也没用。'
    ];
    const randomMsg = messages[Math.floor(Math.random() * messages.length)];

    const message = document.createElement('div');
    message.className = 'mentor-message';
    message.innerHTML = `
      <div class="mentor-avatar">👨</div>
      <div class="mentor-content">
        <div class="mentor-name">老王</div>
        <div class="mentor-text">${randomMsg}</div>
        <button class="mentor-btn">和老王聊聊</button>
      </div>
    `;
    container.appendChild(message);
  },

  renderSkillPreview(container) {
    const state = window.GameState.get();
    const skills = state.skills || {};

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">🌟 技能树</h3>
      </div>
      <div class="skill-preview">
        <div class="skill-branch"><div class="skill-branch-icon">📊</div><div class="skill-branch-name">技术分析</div><div class="skill-branch-count">${(skills.technical || []).length} 已点亮</div></div>
        <div class="skill-branch"><div class="skill-branch-icon">📈</div><div class="skill-branch-name">基本面</div><div class="skill-branch-count">${(skills.fundamental || []).length} 已点亮</div></div>
        <div class="skill-branch"><div class="skill-branch-icon">⚖️</div><div class="skill-branch-name">套利</div><div class="skill-branch-count">${(skills.arbitrage || []).length} 已点亮</div></div>
        <div class="skill-branch"><div class="skill-branch-icon">🤖</div><div class="skill-branch-name">机器学习</div><div class="skill-branch-count">${(skills.ml || []).length} 已点亮</div></div>
      </div>
    `;

    card.querySelectorAll('.skill-branch').forEach(el => {
      el.onclick = () => this.switchView('skills');
    });
    container.appendChild(card);
  },

  async renderMarketPreview(container) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">📊 市场概览</h3>
      </div>
      <div class="market-list" id="market-preview-list">
        <div style="text-align: center; padding: 20px; color: var(--text-muted);">加载中...</div>
      </div>
    `;
    container.appendChild(card);

    try {
      const result = await window.GameAPI.getMarket();
      const list = card.querySelector('#market-preview-list');
      list.innerHTML = '';
      result.varieties.slice(0, 5).forEach(item => {
        const changeClass = item.change >= 0 ? 'up' : 'down';
        const sign = item.change >= 0 ? '+' : '';
        const el = document.createElement('div');
        el.className = 'market-item';
        el.innerHTML = `<span class="code">${item.code}</span><span class="name">${item.name}</span><span class="change ${changeClass}">${sign}${item.change.toFixed(1)}%</span>`;
        list.appendChild(el);
      });
    } catch (e) {
      console.error('获取市场数据失败:', e);
    }
  },

  async renderSideQuests(container) {
    try {
      const result = await window.GameAPI.getSideQuests();
      const quests = result.data.quests;

      if (quests.length === 0) {
        return;
      }

      const card = document.createElement('div');
      card.className = 'card side-quests-card';
      card.innerHTML = `
        <div class="card-header">
          <h3 class="card-title">🎯 支线任务</h3>
          <span class="card-badge hot">市场热点</span>
        </div>
        <div class="side-quests-list"></div>
      `;

      const list = card.querySelector('.side-quests-list');
      quests.forEach(quest => {
        const questEl = document.createElement('div');
        questEl.className = 'side-quest-item';
        questEl.innerHTML = `
          <div class="quest-name">${quest.name}</div>
          <div class="quest-desc">${quest.description}</div>
          <div class="quest-reward">
            <span>⭐ ${quest.reward.experience}经验</span>
            <span>🌟 ${quest.reward.skillPoints}技能点</span>
          </div>
        `;
        questEl.onclick = () => this.startSideQuest(quest);
        list.appendChild(questEl);
      });

      container.appendChild(card);
    } catch (e) {
      console.error('获取支线任务失败:', e);
    }
  },

  async startSideQuest(quest) {
    const result = await this.showDialog({
      avatar: '👨',
      content: `发现支线任务：【${quest.name}】\n\n${quest.description}\n\n完成后可获得：\n⭐ ${quest.reward.experience} 经验值\n🌟 ${quest.reward.skillPoints} 技能点`,
      buttons: [
        { text: '接受任务', value: 'accept', primary: true },
        { text: '稍后再说', value: 'later' }
      ]
    });

    if (result === 'accept') {
      this.showToast(`已记录线索：${quest.name}`);
    }
  },

  // ========== 技能树 ==========

  renderSkills(container) {
    const state = window.GameState.get();
    const skills = state.skills || {};

    const main = document.createElement('div');
    main.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🌟 技能树</h3>
          <span class="skill-points">技能点: ${state.resources.skillPoints || 0}</span>
        </div>
        <div class="skill-branches" id="skill-branches"></div>
      </div>
      <div id="skill-detail-panel"></div>
    `;
    container.appendChild(main);

    // 渲染流派卡片
    const branchesContainer = main.querySelector('#skill-branches');
    const branches = [
      { key: 'technical', name: '技术分析流', icon: '📊', desc: '趋势判断、指标运用' },
      { key: 'fundamental', name: '基本面流派', icon: '📈', desc: '数据分析、产业研究' },
      { key: 'arbitrage', name: '套利流派', icon: '⚖️', desc: '价差交易、跨市场' },
      { key: 'ml', name: '机器学习流', icon: '🤖', desc: 'AI进阶应用' }
    ];

    branches.forEach(branch => {
      const count = (skills[branch.key] || []).length;
      const card = document.createElement('div');
      card.className = `skill-branch-card ${count > 0 ? 'active' : ''}`;
      card.innerHTML = `
        <div class="icon">${branch.icon}</div>
        <h3>${branch.name}</h3>
        <p>${branch.desc}</p>
        <div class="skill-count">${count} 已点亮</div>
      `;
      card.onclick = () => this.showSkillBranch(branch.key, branch);
      branchesContainer.appendChild(card);
    });
  },

  async showSkillBranch(branchKey, branchInfo) {
    const panel = document.getElementById('skill-detail-panel');
    if (!panel) return;

    panel.innerHTML = '<div style="text-align: center; padding: 40px;">加载中...</div>';

    try {
      const response = await fetch(`/api/skills/${branchKey}`, { credentials: 'include' });
      const result = await response.json();
      const data = result.data;

      const state = window.GameState.get();
      const unlockedSkills = state.skills[branchKey] || [];

      const levelNames = { basic: '基础', intermediate: '中级', advanced: '高级', expert: '专家' };

      let skillsHtml = '';
      data.skills.forEach(skill => {
        const isUnlocked = unlockedSkills.includes(skill.id);
        const canUnlock = this.checkSkillRequirement(skill, state, unlockedSkills);

        skillsHtml += `
          <div class="skill-node ${isUnlocked ? 'unlocked' : ''} ${canUnlock ? 'available' : 'locked'}">
            <div class="skill-node-icon">${isUnlocked ? '✨' : canUnlock ? '⭕' : '🔒'}</div>
            <div class="skill-node-info">
              <div class="skill-node-name">${skill.name}</div>
              <div class="skill-node-level">${levelNames[skill.level] || skill.level}</div>
              <div class="skill-node-desc">${skill.description}</div>
            </div>
            ${!isUnlocked && canUnlock ? `<button class="unlock-btn" onclick="window.GameUI.unlockSkill('${branchKey}', '${skill.id}')">点亮</button>` : ''}
          </div>
        `;
      });

      panel.innerHTML = `
        <div class="skill-detail-card">
          <div class="skill-detail-header">
            <span class="back-btn" onclick="document.getElementById('skill-detail-panel').innerHTML=''">← 返回</span>
            <h3>${branchInfo.icon} ${branchInfo.name}</h3>
          </div>
          <div class="skill-nodes-list">
            ${skillsHtml}
          </div>
        </div>
      `;
    } catch (e) {
      panel.innerHTML = `<div class="error" style="padding: 20px; text-align: center;">加载失败: ${e.message}</div>`;
    }
  },

  checkSkillRequirement(skill, state, unlockedSkills) {
    const req = skill.requirement;

    // 检查前置技能
    if (req.skills) {
      for (const s of req.skills) {
        if (!unlockedSkills.includes(s)) return false;
      }
    }

    // 检查经验值
    if (req.exp && state.user.experience < req.exp) return false;

    // 检查技能点
    if ((state.resources.skillPoints || 0) < 1) return false;

    return true;
  },

  async unlockSkill(branch, skillId) {
    try {
      const result = await window.GameAPI.unlockSkill(branch, skillId);
      if (!result.success) {
        throw new Error(result.error || '解锁失败');
      }

      await window.GameState.reload();

      this.showReward({
        title: '技能点亮',
        items: [
          { icon: '✨', text: '新技能已解锁！' }
        ]
      });

      setTimeout(() => {
        const state = window.GameState.get();
        const branches = {
          technical: { icon: '📊', name: '技术分析流' },
          fundamental: { icon: '📈', name: '基本面流派' },
          arbitrage: { icon: '⚖️', name: '套利流派' },
          ml: { icon: '🤖', name: '机器学习流' }
        };
        this.showSkillBranch(branch, branches[branch] || { icon: '', name: '' });
        window.Game.renderContent();
      }, 500);
    } catch (error) {
      alert(error.message || '技能解锁失败');
    }
  },

  // ========== 成长墙 ==========

  renderGrowth(container) {
    const state = window.GameState.get();
    const badges = state.achievements?.badges || [];

    const allAchievements = [
      { id: 'first-trade', icon: '🎯', name: '初次交易', desc: '完成第一次模拟交易' },
      { id: 'profit-100', icon: '💰', name: '小赚一笔', desc: '单次盈利超过100' },
      { id: 'master-ma', icon: '📈', name: '均线大师', desc: '掌握均线策略' },
      { id: 'risk-controller', icon: '🛡️', name: '风控达人', desc: '连续5次止损执行' },
      { id: 'speed-learner', icon: '📚', name: '学习达人', desc: '一天完成3个任务' },
      { id: 'first-strategy', icon: '🧠', name: '策略新手', desc: '创建第一个策略' }
    ];

    const main = document.createElement('div');
    main.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🏆 成长墙</h3>
          <span class="card-badge">${allAchievements.filter(a => badges.includes(a.id)).length}/${allAchievements.length}</span>
        </div>
        <div class="growth-wall">
          ${allAchievements.map(a => `
            <div class="achievement-card ${badges.includes(a.id) ? 'unlocked' : 'locked'}">
              <div class="achievement-icon">${a.icon}</div>
              <div class="achievement-name">${a.name}</div>
              <div class="achievement-desc">${a.desc}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    container.appendChild(main);
  },

  // ========== 市场 ==========

  async renderMarket(container) {
    const state = window.GameState.get();
    const positions = state.positions || [];

    const main = document.createElement('div');

    // 交易面板
    main.innerHTML = `
      <div class="card trading-card">
        <div class="card-header">
          <h3 class="card-title">📈 模拟交易</h3>
          <span class="balance">可用: ¥${(state.resources.virtualMoney || 0).toLocaleString()}</span>
        </div>
        <div class="trading-body">
          <div class="trade-form">
            <div class="form-row">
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
            <div class="form-row">
              <label>数量</label>
              <input type="number" id="trade-volume" min="1" value="1" />
            </div>
            <div class="form-row">
              <label>价格</label>
              <span id="current-price">加载中...</span>
            </div>
            <div class="form-actions">
              <button class="buy-btn" onclick="window.GameUI.executeBuy()">买入</button>
              <button class="sell-btn" onclick="window.GameUI.executeSell()">卖出</button>
            </div>
          </div>
          <div class="positions-panel">
            <h4>当前持仓</h4>
            <div id="positions-list"></div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">📊 行情</h3>
        </div>
        <div class="market-list" id="full-market-list"></div>
      </div>
    `;
    container.appendChild(main);

    // 加载价格
    this.updateTradePrice();

    // 渲染持仓
    this.renderPositions(positions);

    // 加载市场数据
    try {
      const result = await window.GameAPI.getMarket();
      const list = main.querySelector('#full-market-list');
      list.innerHTML = '';
      result.varieties.forEach(item => {
        const changeClass = item.change >= 0 ? 'up' : 'down';
        const sign = item.change >= 0 ? '+' : '';
        const el = document.createElement('div');
        el.className = 'market-item clickable';
        el.innerHTML = `
          <span class="code">${item.code}</span>
          <span class="name">${item.name}</span>
          <span class="change ${changeClass}">${sign}${item.change.toFixed(2)}%</span>
        `;
        el.onclick = () => {
          document.getElementById('trade-code').value = item.code;
          this.updateTradePrice();
        };
        list.appendChild(el);
      });
    } catch (e) {
      console.error('获取市场数据失败:', e);
    }
  },

  async updateTradePrice() {
    const code = document.getElementById('trade-code')?.value;
    if (!code) return;

    try {
      const result = await window.GameAPI.getPrice(code);
      const priceEl = document.getElementById('current-price');
      if (priceEl) {
        priceEl.textContent = `¥${result.data.price.toFixed(2)}`;
        priceEl.dataset.price = result.data.price;
      }
    } catch (e) {
      console.error('获取价格失败', e);
    }
  },

  renderPositions(positions) {
    const list = document.getElementById('positions-list');
    if (!list) return;

    if (!positions || positions.length === 0) {
      list.innerHTML = '<div class="empty-positions">暂无持仓</div>';
      return;
    }

    list.innerHTML = positions.map(pos => `
      <div class="position-item">
        <span class="pos-code">${pos.code}</span>
        <span class="pos-volume">${pos.volume}手</span>
        <span class="pos-cost">成本: ¥${pos.avgPrice.toFixed(0)}</span>
      </div>
    `).join('');
  },

  async executeBuy() {
    const code = document.getElementById('trade-code').value;
    const volume = parseInt(document.getElementById('trade-volume').value) || 1;

    try {
      const result = await window.GameAPI.buy(code, volume);
      if (result.success) {
        alert(`买入成功！\n成本: ¥${result.data.position.avgPrice.toFixed(2)}\n持仓: ${result.data.position.volume}手\n余额: ¥${result.data.balance.toFixed(0)}`);
        await window.GameState.init();
        window.Game.renderContent();
      }
    } catch (e) {
      const errData = JSON.parse(e.message);
      alert('买入失败: ' + (errData.error || e.message));
    }
  },

  async executeSell() {
    const code = document.getElementById('trade-code').value;
    const volume = parseInt(document.getElementById('trade-volume').value) || 1;

    try {
      const result = await window.GameAPI.sell(code, volume);
      if (result.success) {
        const profitText = result.data.isProfit ? `盈利 ¥${result.data.profit.toFixed(0)}` : `亏损 ¥${Math.abs(result.data.profit).toFixed(0)}`;
        alert(`卖出成功！\n${profitText}\n余额: ¥${result.data.balance.toFixed(0)}`);
        await window.GameState.init();
        window.Game.renderContent();
      }
    } catch (e) {
      const errData = JSON.parse(e.message);
      alert('卖出失败: ' + (errData.error || e.message));
    }
  },

  // ========== 策略编辑器 ==========

  async renderStrategiesPage(content) {
    const main = content || document.getElementById('main-content');
    main.innerHTML = `
      <div class="strategies-page">
        <div class="strategies-header">
          <h2>策略代码编辑器</h2>
          <div class="strategies-actions">
            <button class="btn btn-secondary" onclick="window.GameUI.showTemplates()">选择模板</button>
            <button class="btn btn-primary" onclick="window.GameUI.createStrategy()">新建策略</button>
          </div>
        </div>
        <div class="strategies-body">
          <div class="templates-panel" id="templates-panel" style="display: none;"></div>
          <div class="editor-panel">
            <div class="editor-toolbar">
              <input type="text" id="strategy-name" placeholder="策略名称" class="strategy-name-input">
              <input type="text" id="strategy-desc" placeholder="策略描述" class="strategy-desc-input">
            </div>
            <textarea id="strategy-code" class="code-editor" placeholder="在此编写策略代码..."></textarea>
            <div class="editor-actions">
              <button class="btn btn-primary" onclick="window.GameUI.saveStrategy()">保存</button>
              <button class="btn btn-secondary" onclick="window.GameUI.clearEditor()">清空</button>
            </div>
          </div>
          <div class="saved-strategies">
            <h3>已保存的策略</h3>
            <div id="strategies-list" class="strategies-list"></div>
          </div>
        </div>
      </div>
    `;

    // 加载已保存的策略
    await this.loadSavedStrategies();
  },

  async showTemplates() {
    const panel = document.getElementById('templates-panel');
    if (panel.style.display === 'block') {
      panel.style.display = 'none';
      return;
    }

    try {
      const result = await window.GameAPI.get('/strategies/templates');
      panel.innerHTML = Object.entries(result.data).map(([key, template]) => `
        <div class="template-card" onclick="window.GameUI.useTemplate('${key}')">
          <h4>${template.name}</h4>
          <p>${template.description}</p>
          <button class="btn btn-sm">使用模板</button>
        </div>
      `).join('');
      panel.style.display = 'block';
    } catch (e) {
      console.error('加载模板失败:', e);
    }
  },

  async useTemplate(templateKey) {
    try {
      const result = await window.GameAPI.get('/strategies/templates');
      const template = result.data[templateKey];
      if (template) {
        document.getElementById('strategy-name').value = template.name;
        document.getElementById('strategy-desc').value = template.description;
        document.getElementById('strategy-code').value = template.code;
        document.getElementById('templates-panel').style.display = 'none';
      }
    } catch (e) {
      console.error('加载模板失败:', e);
    }
  },

  async loadSavedStrategies() {
    const list = document.getElementById('strategies-list');
    try {
      const result = await window.GameAPI.get('/strategies');
      if (!result.data || result.data.length === 0) {
        list.innerHTML = '<div class="empty-strategies">暂无保存的策略</div>';
        return;
      }

      list.innerHTML = result.data.map(s => `
        <div class="saved-strategy-item" data-id="${s.id}">
          <div class="strategy-info">
            <span class="strategy-item-name">${s.name}</span>
            <span class="strategy-date">${new Date(s.updatedAt).toLocaleDateString()}</span>
          </div>
          <div class="strategy-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.GameUI.editStrategy('${s.id}')">编辑</button>
            <button class="btn btn-sm btn-danger" onclick="window.GameUI.deleteStrategy('${s.id}')">删除</button>
          </div>
        </div>
      `).join('');
    } catch (e) {
      console.error('加载策略失败:', e);
    }
  },

  createStrategy() {
    document.getElementById('strategy-name').value = '';
    document.getElementById('strategy-desc').value = '';
    document.getElementById('strategy-code').value = '';
    window.GameUI.currentStrategyId = null;
  },

  async editStrategy(strategyId) {
    try {
      const result = await window.GameAPI.get('/strategies');
      const strategy = result.data.find(s => s.id === strategyId);
      if (strategy) {
        document.getElementById('strategy-name').value = strategy.name;
        document.getElementById('strategy-desc').value = strategy.description || '';
        document.getElementById('strategy-code').value = strategy.code;
        window.GameUI.currentStrategyId = strategyId;
      }
    } catch (e) {
      console.error('加载策略失败:', e);
    }
  },

  async saveStrategy() {
    const name = document.getElementById('strategy-name').value.trim();
    const desc = document.getElementById('strategy-desc').value.trim();
    const code = document.getElementById('strategy-code').value.trim();

    if (!name || !code) {
      alert('请填写策略名称和代码');
      return;
    }

    try {
      if (window.GameUI.currentStrategyId) {
        // 更新现有策略
        const result = await window.GameAPI.put(`/strategies/${window.GameUI.currentStrategyId}`, {
          name, code, description: desc
        });
        alert('策略更新成功！');
      } else {
        // 创建新策略
        const result = await window.GameAPI.post('/strategies', {
          name, code, description: desc
        });
        window.GameUI.currentStrategyId = result.data.id;
        alert('策略保存成功！');
      }
      await this.loadSavedStrategies();
    } catch (e) {
      console.error('保存策略失败:', e);
      alert('保存失败，请检查后端服务');
    }
  },

  async deleteStrategy(strategyId) {
    if (!confirm('确定删除此策略？')) return;

    try {
      await window.GameAPI.delete(`/strategies/${strategyId}`);
      alert('策略已删除');
      if (window.GameUI.currentStrategyId === strategyId) {
        this.createStrategy();
      }
      await this.loadSavedStrategies();
    } catch (e) {
      console.error('删除策略失败:', e);
    }
  },

  clearEditor() {
    if (confirm('确定清空编辑器？')) {
      this.createStrategy();
    }
  }
};
