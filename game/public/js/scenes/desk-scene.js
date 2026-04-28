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
          action: 'trading'
        },
        {
          id: 'taskBoard',
          name: '任务看板',
          position: { x: '15%', y: '20%' },
          size: { width: '12%', height: '15%' },
          action: 'questBoard'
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
        },
        {
          id: 'intelTerminal',
          name: '情报终端',
          position: { x: '75%', y: '30%' },
          size: { width: '12%', height: '20%' },
          action: 'intel'
        }
      ]
    });

    this.marketDayData = null;
    this.marketWidgetEl = null;
    this.newsTickerEl = null;
    this.marketDayRequestToken = 0;
    this.runWidgetEl = null;
    this.runWidgetRequestToken = 0;
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    console.log('[DeskScene] 物件点击:', obj.id, 'action:', obj.action);
    switch (obj.action) {
      case 'questBoard':
        this.showQuestBoard();
        break;
      case 'intel':
        if (window.IntelBoardInstance && window.IntelBoardInstance.container) {
          window.IntelBoardInstance.show();
        } else {
          window.GameUI.showToast('情报终端暂未接入，或正在维护中...');
        }
        break;
      case 'tasks':
        this.showTaskPanel();
        break;
      case 'trading':
        if (window.TradingTerminal) {
          window.TradingTerminal.show();
        } else {
          window.GameUI.showToast('交易终端连接失败，请稍后再试。');
        }
        break;
      case 'phone':
        if (window.PhoneDialog) {
          window.PhoneDialog.show();
        } else {
          window.GameUI.showToast('手机没电了，暂时无法使用。');
        }
        break;
      case 'chat':
        this.triggerRandomChat();
        break;
    }
  }

  /**
   * 显示任务看板
   */
  async showQuestBoard() {

    // 创建任务看板 overlay
    const overlay = document.createElement('div');
    overlay.className = 'quest-board-overlay';
    overlay.style.cssText = `
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.7); z-index: 9999;
      display: flex; align-items: center; justify-content: center;
    `;

    const board = document.createElement('div');
    board.style.cssText = `
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      border: 1px solid rgba(0, 212, 255, 0.3); border-radius: 12px;
      padding: 24px; width: 90%; max-width: 500px; max-height: 80vh;
      overflow-y: auto; box-shadow: 0 0 30px rgba(0, 212, 255, 0.2);
    `;

    board.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
        <h3 style="color:#fff; margin:0; font-size:18px;">📋 任务看板</h3>
        <button class="quest-board-close" style="background:none; border:none; color:#888; font-size:20px; cursor:pointer; padding:4px 8px;">✕</button>
      </div>
      <div class="quest-board-list" style="color:#aaa; text-align:center; padding:20px;">加载中...</div>
    `;

    overlay.appendChild(board);
    document.body.appendChild(overlay);

    // 关闭按钮
    board.querySelector('.quest-board-close').addEventListener('click', () => {
      overlay.remove();
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });

    // 加载任务数据
    try {
      const response = await fetch('/api/quest', { credentials: 'include' });
      const data = await response.json();

      const listEl = board.querySelector('.quest-board-list');
      if (!data.success || !data.data) {
        listEl.innerHTML = '<p>暂无任务</p>';
        return;
      }

      const state = window.GameState?.get();
      const position = state?.user?.position || 'apprentice';
      const quests = data.data?.[position] || [];

      if (quests.length === 0) {
        listEl.innerHTML = '<p>暂无任务，去找老王聊聊吧！</p>';
        return;
      }

      listEl.innerHTML = quests.map(quest => {
        const status = quest.status || 'locked';
        const statusText = status === 'completed' ? '✅ 已完成' :
                           status === 'in_progress' ? '🔄 进行中' :
                           status === 'unlocked' ? '🆕 可接取' : '🔒 未解锁';
        const isClickable = status !== 'locked';
        return `
          <div class="quest-board-item" data-quest-id="${quest.id}" style="
            background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
            border-radius: 8px; padding: 16px; margin-bottom: 12px;
            ${isClickable ? 'cursor:pointer; border-color: rgba(0,212,255,0.5);' : 'opacity:0.5;'}
          ">
            <div style="display:flex; justify-content:space-between; align-items:start; margin-bottom:8px;">
              <h4 style="color:#fff; margin:0; font-size:16px;">${quest.name}</h4>
              <span style="font-size:12px; color:#888;">${statusText}</span>
            </div>
            <p style="color:#aaa; font-size:13px; margin:0 0 8px 0;">${quest.description || ''}</p>
            <div style="display:flex; gap:16px; font-size:12px;">
              <span style="color:#FFD700;">⭐ ${quest.rewards?.experience || 0} XP</span>
              <span style="color:#4CAF50;">💰 ¥${quest.rewards?.money || 0}</span>
            </div>
            ${isClickable ? '<button class="quest-board-accept" style="width:100%; margin-top:12px; background:linear-gradient(135deg,#00d4ff,#0099cc); color:#fff; border:none; padding:8px; border-radius:4px; cursor:pointer; font-size:14px;">' + (status === 'in_progress' ? '继续任务' : '接受任务') + '</button>' : ''}
          </div>
        `;
      }).join('');

      // 绑定任务卡片点击
      listEl.querySelectorAll('.quest-board-item').forEach(item => {
        item.addEventListener('click', async (e) => {
          if (item.style.opacity === '0.5') {
            if (window.GameUI) {
              window.GameUI.showToast('该任务尚未解锁，请先完成前置条件或提升职级');
            }
            return;
          }
          if (e.target.classList.contains('quest-board-accept') || e.target.closest('.quest-board-item')) {
            const questId = item.dataset.questId;
            if (!questId) return;
            overlay.remove();
            this.startQuest(questId);
          }
        });
      });
    } catch (error) {
      console.error('加载任务失败:', error);
      const listEl = board.querySelector('.quest-board-list');
      listEl.innerHTML = '<p style="color:#ef4444;">加载失败，请检查网络连接</p>';
    }
  }

  /**
   * 开始任务
   */
  async startQuest(questId) {
    try {
      // 接取任务（标记为进行中）
      const response = await fetch(`/api/quest/${questId}/start`, {
        method: 'POST',
        credentials: 'include'
      });
      const result = await response.json();

      if (!result.success || !result.data) {
        console.error('接取任务失败:', result.error);
        window.GameUI?.showToast(result.error || '开始任务失败');
        return;
      }

      const quest = result.data.quest;

      // 显示老王开场对话
      const intro = quest.mentor?.intro || quest.description || '';
      const dialogResult = await window.GameUI.showDialog({
        avatar: '👨',
        content: intro,
        buttons: [{ text: '开始任务', value: 'start', primary: true }]
      });

      if (dialogResult === 'start') {
        // 根据任务类型分流
        if (quest.type === 'quiz' && window.QuizPanel) {
          // 问答类任务：启动问答面板
          window.QuizPanel.start(quest);
        } else if (quest.scenes && quest.scenes.length > 0 && window.SceneManager) {
          // 有场景的任务：切换到第一个场景
          window.SceneManager.switchTo(quest.scenes[0].id);
        } else if (window.TaskPanel && typeof window.TaskPanel.show === 'function') {
          window.TaskPanel.show(quest);
        } else {
          window.GameUI?.showToast('任务面板未加载');
        }
      }
    } catch (error) {
      console.error('开始任务失败:', error);
    }
  }

  /**
   * 显示任务面板
   */
  showTaskPanel() {
    try {
      const content = this.renderTaskList();
      window.SidePanel.show({
        title: '📋 我的任务',
        content: content || '<div>无内容</div>'
      });
    } catch (e) {
      console.error('showTaskPanel error:', e);
      window.SidePanel.show({
        title: '📋 我的任务',
        content: '<div class="empty-tasks">暂无任务</div>'
      });
    }
  }

  /**
   * 渲染任务列表
   */
  renderTaskList() {
    const state = window.GameState ? window.GameState.get() : {};
    const currentQuest = state.tasks?.current || null;
    const available = Array.isArray(state.tasks?.available) ? state.tasks.available : [];
    const completed = Array.isArray(state.tasks?.completed) ? state.tasks.completed : [];

    let html = '<div class="task-panel">';

    if (!currentQuest && available.length === 0 && completed.length === 0) {
      html += '<div class="empty-tasks">暂无任务，去找老王接任务吧！</div>';
    } else {
      if (currentQuest) {
        html += `
          <div class="task-item in_progress">
            <div class="task-name">${this.escapeHtml(currentQuest)}</div>
            <div class="task-status">进行中</div>
          </div>
        `;
      }

      available.forEach((questId) => {
        html += `
          <div class="task-item pending">
            <div class="task-name">${this.escapeHtml(questId)}</div>
            <div class="task-status">可接取</div>
          </div>
        `;
      });

      completed.slice(-5).reverse().forEach((questId) => {
        html += `
          <div class="task-item completed">
            <div class="task-name">${this.escapeHtml(questId)}</div>
            <div class="task-status">已完成</div>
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

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async loadMarketDay(force = false) {
    const today = new Date().toISOString().slice(0, 10);
    if (!force && this.marketDayData && this.marketDayData.dateKey === today) {
      return this.marketDayData;
    }

    let result;
    if (window.GameAPI && typeof window.GameAPI.getMarketDay === 'function') {
      result = await window.GameAPI.getMarketDay();
    } else {
      const response = await fetch('/api/market/day', { credentials: 'include' });
      if (!response.ok) {
        throw new Error(`获取 marketDay 失败: ${response.status}`);
      }
      result = await response.json();
    }

    if (!result?.success || !result?.data) {
      throw new Error(result?.error || 'marketDay 返回异常');
    }

    this.marketDayData = result.data;
    return this.marketDayData;
  }

  removeMarketDayWidget() {
    if (this.marketWidgetEl && this.marketWidgetEl.parentNode) {
      this.marketWidgetEl.parentNode.removeChild(this.marketWidgetEl);
    }
    this.marketWidgetEl = null;
  }

  renderCompactOpportunity(item) {
    const directionText = item.direction === 'short' ? '看空' : '看多';
    const directionClass = item.direction === 'short' ? 'is-short' : 'is-long';
    return `
      <div class="desk-marketday-item">
        <div class="desk-marketday-item-head">
          <span class="desk-marketday-code">${this.escapeHtml(item.code)}</span>
          <span class="desk-marketday-direction ${directionClass}">${directionText}</span>
          <span class="desk-marketday-confidence">${Math.round((item.confidence || 0) * 100)}%</span>
        </div>
        <div class="desk-marketday-item-reason">${this.escapeHtml(item.reason)}</div>
      </div>
    `;
  }

  renderCompactGoal(item) {
    return `
      <div class="desk-marketday-goal">
        <div class="desk-marketday-goal-title">${this.escapeHtml(item.title)}</div>
        <div class="desk-marketday-goal-desc">${this.escapeHtml(item.description)}</div>
      </div>
    `;
  }

  async renderMarketDayWidget(force = false) {
    this.marketDayRequestToken += 1;
    const token = this.marketDayRequestToken;

    this.removeMarketDayWidget();
    if (!this.container) return;

    const widget = document.createElement('div');
    widget.className = 'desk-marketday-widget';
    widget.innerHTML = `
      <div class="desk-marketday-loading">正在加载今日机会...</div>
    `;
    widget.addEventListener('click', (event) => event.stopPropagation());
    this.container.appendChild(widget);
    this.marketWidgetEl = widget;

    try {
      const day = await this.loadMarketDay(force);
      if (token !== this.marketDayRequestToken || !this.marketWidgetEl) {
        return;
      }

      const opportunities = (day.opportunities || []).slice(0, 2).map(item => this.renderCompactOpportunity(item)).join('');
      const goals = (day.midGoals || []).slice(0, 2).map(item => this.renderCompactGoal(item)).join('');

      widget.innerHTML = `
        <div class="desk-marketday-topline">
          <span class="desk-marketday-badge">当日主题</span>
          <span class="desk-marketday-date">${this.escapeHtml(day.dateKey)}</span>
        </div>
        <div class="desk-marketday-theme">${this.escapeHtml(day.theme || '暂无主题')}</div>

        <div class="desk-marketday-section">
          <div class="desk-marketday-section-title">今日机会</div>
          <div class="desk-marketday-list">${opportunities || '<div class="desk-marketday-empty">暂无机会数据</div>'}</div>
        </div>

        <div class="desk-marketday-section">
          <div class="desk-marketday-section-title">中层目标</div>
          <div class="desk-marketday-list">${goals || '<div class="desk-marketday-empty">暂无目标数据</div>'}</div>
        </div>

        <div class="desk-marketday-actions">
          <button class="desk-marketday-btn" data-marketday-action="open">查看全量情报</button>
          <button class="desk-marketday-btn is-ghost" data-marketday-action="refresh">刷新</button>
        </div>
      `;

      widget.addEventListener('click', async (event) => {
        const actionEl = event.target.closest('[data-marketday-action]');
        if (!actionEl) return;
        const action = actionEl.dataset.marketdayAction;
        if (action === 'open') {
          this.showMarketDayDetailPanel();
        } else if (action === 'refresh') {
          await this.renderMarketDayWidget(true);
        }
      });
    } catch (error) {
      if (token !== this.marketDayRequestToken || !this.marketWidgetEl) {
        return;
      }
      widget.innerHTML = `
        <div class="desk-marketday-error">
          <div class="desk-marketday-error-title">今日机会加载失败</div>
          <div class="desk-marketday-error-msg">${this.escapeHtml(error.message)}</div>
          <button class="desk-marketday-btn is-ghost" data-marketday-action="retry">重试</button>
        </div>
      `;
      widget.addEventListener('click', async (event) => {
        const actionEl = event.target.closest('[data-marketday-action]');
        if (!actionEl) return;
        if (actionEl.dataset.marketdayAction === 'retry') {
          await this.renderMarketDayWidget(true);
        }
      });
    }
  }

  async renderNewsTicker() {
    this.removeNewsTicker();
    if (!this.container) return;

    const tickerContainer = document.createElement('div');
    tickerContainer.className = 'news-ticker-container';
    tickerContainer.innerHTML = `
      <div class="news-ticker-label">MARKET LIVE</div>
      <div class="news-ticker-wrapper">
        <div class="news-ticker-list">
          <div class="news-ticker-item">新闻加载中...</div>
        </div>
      </div>
    `;
    this.container.appendChild(tickerContainer);
    this.newsTickerEl = tickerContainer;

    const renderTickerStatus = (message) => {
      if (!this.newsTickerEl) return;
      const list = this.newsTickerEl.querySelector('.news-ticker-list');
      if (!list) return;
      list.style.animation = 'none';
      list.style.position = 'static';
      list.innerHTML = `<div class="news-ticker-item">${this.escapeHtml(message)}</div>`;
    };

    try {
      let response = await fetch('/api/market/news', { credentials: 'include' });
      if (response.status === 401 && window.GameAPI?.createGuestSession) {
        await window.GameAPI.createGuestSession();
        response = await fetch('/api/market/news', { credentials: 'include' });
      }

      const data = await response.json();
      if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
        renderTickerStatus('暂无新闻快讯');
        return;
      }

      // 去重：避免同标题新闻在同一轮中重复出现，提升可读性
      const uniqueNews = [];
      const seenTitles = new Set();
      for (const news of data.data) {
        const titleKey = String(news?.title || '').trim();
        if (!titleKey || seenTitles.has(titleKey)) continue;
        seenTitles.add(titleKey);
        uniqueNews.push(news);
      }
      if (uniqueNews.length === 0) {
        renderTickerStatus('暂无新闻快讯');
        return;
      }

      let itemsHtml = '';
      uniqueNews.forEach(news => {
        let badgeHtml = '';
        if (news.level === 'urgent') {
          badgeHtml = '<span class="news-badge urgent">紧急</span>';
        } else if (news.level === 'warning') {
          badgeHtml = '<span class="news-badge warning">预警</span>';
        } else {
          badgeHtml = '<span class="news-badge info">资讯</span>';
        }

        let varietyHtml = '';
        if (news.variety) {
          varietyHtml = `<span class="news-variety">[${this.escapeHtml(news.variety)}]</span>`;
        }

        const timeStr = new Date(news.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        itemsHtml += `
          <div class="news-ticker-item interactable-news" data-news-id="${news.id}" style="cursor: pointer; gap: 8px;">
            <span class="news-time">[${timeStr}]</span>
            ${badgeHtml}
            ${varietyHtml}
            <span class="news-title">${this.escapeHtml(news.title)}</span>
          </div>
        `;
      });

      const listEl = tickerContainer.querySelector('.news-ticker-list');
      if (!listEl) return;
      // 复用 CSS keyframes(ticker)：需要重复一份内容以保证循环衔接
      listEl.innerHTML = `${itemsHtml}${itemsHtml}`;
      const duration = `${Math.max(30, uniqueNews.length * 4)}s`;
      listEl.style.left = '0';
      listEl.style.top = '0';
      listEl.style.transform = 'translateX(0)';
      // 强制重启动画，避免刷新后沿用旧时间轴导致初始内容不在可视区
      listEl.style.animation = 'none';
      void listEl.offsetWidth;
      listEl.style.animation = `ticker ${duration} linear infinite`;

      setTimeout(() => {
        const items = tickerContainer.querySelectorAll('.interactable-news');
        items.forEach(item => {
          item.addEventListener('click', async () => {
            const newsId = item.getAttribute('data-news-id');
            const newsObj = uniqueNews.find(n => String(n.id) === String(newsId));
            if (!newsObj) return;

            let detailText = (newsObj.content || '').trim();
            const boilerplate =
              !detailText ||
              detailText === `市场快讯：${newsObj.title}` ||
              detailText === `根据最新外部真实资讯：${newsObj.title}。` ||
              detailText === `根据最新外部真实资讯：${newsObj.title}。该消息被机构评级为重要，相关品种：${newsObj.variety || ''}。`;

            if (boilerplate) {
              try {
                const res = await fetch(`/api/market/news/detail?id=${encodeURIComponent(newsObj.id)}`, { credentials: 'include' });
                const detailResp = await res.json();
                if (detailResp.success && detailResp.data && detailResp.data.content) {
                  detailText = detailResp.data.content;
                  if (detailResp.data.url) detailText += `\n\n原文链接: ${detailResp.data.url}`;
                }
              } catch (e) {}
            }

            const result = await window.GameUI.showDialog({
              avatar: '📰',
              content: `${detailText || '该来源暂未提供正文，可点击 AI 深度解读获取扩展内容。'}\n\n来源: ${newsObj.source || '系统'}`,
              buttons: [
                { text: 'AI 深度解读', value: 'ai', primary: true },
                { text: '关闭', value: 'ok' }
              ]
            });

            if (result !== 'ai') return;

            const loadingOverlay = document.createElement('div');
            loadingOverlay.className = 'dialog-overlay';
            loadingOverlay.innerHTML = `
              <div class="dialog-box" style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 150px; background: rgba(0,0,0,0.8);">
                <div class="dialog-avatar" style="animation: spin 2s linear infinite; margin-bottom: 15px; font-size: 32px;">🤖</div>
                <div class="dialog-content" style="text-align: center; color: #00d4ff;">正在由 DeepSeek 生成解读...</div>
              </div>
            `;

            if (!document.getElementById('spin-style')) {
              const style = document.createElement('style');
              style.id = 'spin-style';
              style.innerHTML = '@keyframes spin { 100% { transform: rotate(360deg); } }';
              document.head.appendChild(style);
            }
            document.body.appendChild(loadingOverlay);

            try {
              const res = await fetch(`/api/market/news/analysis?title=${encodeURIComponent(newsObj.title)}`, { credentials: 'include' });
              const resultData = await res.json();

              loadingOverlay.remove();

              if (resultData.success) {
                await window.GameUI.showDialog({
                  avatar: '🤖',
                  content: `【AI 深度解读】\n\n${resultData.data}`,
                  buttons: [{ text: '关闭', value: 'ok', primary: true }]
                });
              } else {
                window.GameUI.showToast(resultData.error || '生成解读失败');
              }
            } catch (error) {
              loadingOverlay.remove();
              window.GameUI.showToast('请求后端失败，请检查网络');
            }
          });
        });
      }, 100);
    } catch (e) {
      console.error('Failed to load news ticker:', e);
      renderTickerStatus('新闻加载失败，请稍后重试');
    }
  }

  removeNewsTicker() {
    if (this.newsTickerEl && this.newsTickerEl.parentNode) {
      this.newsTickerEl.parentNode.removeChild(this.newsTickerEl);
    }
    this.newsTickerEl = null;
  }

  showMarketDayDetailPanel() {
    if (!this.marketDayData || !window.SidePanel) return;

    const opportunities = (this.marketDayData.opportunities || []).map((item) => {
      const directionText = item.direction === 'short' ? '看空' : '看多';
      return `
        <div class="desk-marketday-detail-item" style="cursor: pointer; transition: background 0.2s;" onclick="if(window.TradingTerminal) { window.TradingTerminal.show(); } window.GameUI.showToast('打开终端: ${this.escapeHtml(item.code)}')">
          <div class="desk-marketday-detail-title">
            <span>${this.escapeHtml(item.code)} · ${directionText}</span>
            <span>${Math.round((item.confidence || 0) * 100)}%</span>
          </div>
          <div class="desk-marketday-detail-desc">${this.escapeHtml(item.reason)}</div>
        </div>
      `;
    }).join('');

    const risks = (this.marketDayData.risks || []).map((item) => `
      <div class="desk-marketday-detail-item">
        <div class="desk-marketday-detail-title"><span>${this.escapeHtml(item.title)}</span></div>
        <div class="desk-marketday-detail-desc">${this.escapeHtml(item.description)}</div>
      </div>
    `).join('');

    const goals = (this.marketDayData.midGoals || []).map((item) => `
      <div class="desk-marketday-detail-item">
        <div class="desk-marketday-detail-title"><span>${this.escapeHtml(item.title)}</span></div>
        <div class="desk-marketday-detail-desc">${this.escapeHtml(item.description)}</div>
      </div>
    `).join('');

    const briefings = (this.marketDayData.briefings || []).map((item) => `
      <div class="desk-marketday-briefing">
        <div class="desk-marketday-briefing-head">${this.escapeHtml(item.source)} · ${this.escapeHtml(item.bias)}</div>
        <div class="desk-marketday-briefing-body">${this.escapeHtml(item.content)}</div>
      </div>
    `).join('');

    const content = `
      <div class="desk-marketday-detail">
        <div class="desk-marketday-detail-theme" style="cursor: pointer; background: rgba(255,255,255,0.05); padding: 10px; border-radius: 4px; margin-bottom: 15px; border: 1px solid #333;" onclick="window.GameUI.showToast('这是当日宏观交易主题')">
          <div class="desk-marketday-detail-label">当日主题</div>
          <div class="desk-marketday-detail-main">${this.escapeHtml(this.marketDayData.theme || '暂无')}</div>
          <div class="desk-marketday-detail-date">${this.escapeHtml(this.marketDayData.dateKey || '')}</div>
        </div>
        <div class="desk-marketday-detail-section">
          <h4>今日机会</h4>
          ${opportunities || '<div class="desk-marketday-empty">暂无</div>'}
        </div>
        <div class="desk-marketday-detail-section">
          <h4>中层目标</h4>
          ${goals || '<div class="desk-marketday-empty">暂无</div>'}
        </div>
        <div class="desk-marketday-detail-section">
          <h4>风险提示</h4>
          ${risks || '<div class="desk-marketday-empty">暂无</div>'}
        </div>
        <div class="desk-marketday-detail-section">
          <h4>消息流</h4>
          ${briefings || '<div class="desk-marketday-empty">暂无</div>'}
        </div>
      </div>
    `;

    window.SidePanel.show({
      title: '📈 今日交易日概览',
      content
    });
  }

  removeRunWidget() {
    if (this.runWidgetEl && this.runWidgetEl.parentNode) {
      this.runWidgetEl.parentNode.removeChild(this.runWidgetEl);
    }
    this.runWidgetEl = null;
  }

  async fetchJsonWithGuest(url) {
    let response = await fetch(url, { credentials: 'include' });
    if (response.status === 401 && window.GameAPI?.createGuestSession) {
      await window.GameAPI.createGuestSession();
      response = await fetch(url, { credentials: 'include' });
    }
    const data = await response.json();
    if (!data?.success) {
      const err = new Error(data?.error || '请求失败');
      err.status = response.status;
      throw err;
    }
    return data.data;
  }

  async renderRunWidget(force = false) {
    this.runWidgetRequestToken += 1;
    const token = this.runWidgetRequestToken;

    this.removeRunWidget();
    if (!this.container) return;

    const widget = document.createElement('div');
    widget.className = 'desk-run-widget';
    widget.innerHTML = `<div class="desk-run-loading">正在加载 Run 目标...</div>`;
    widget.addEventListener('click', (event) => event.stopPropagation());
    this.container.appendChild(widget);
    this.runWidgetEl = widget;

    try {
      const [goals, stats, history] = await Promise.all([
        this.fetchJsonWithGuest('/api/run/daily-goals'),
        this.fetchJsonWithGuest('/api/run/stats'),
        this.fetchJsonWithGuest('/api/run/history?limit=5')
      ]);
      if (token !== this.runWidgetRequestToken || !this.runWidgetEl) return;

      const goalItems = (goals?.goals || []).slice(0, 3);
      const historyItems = Array.isArray(history) ? history.slice(0, 3) : [];

      widget.innerHTML = `
        <div class="desk-run-topline">
          <span class="desk-run-badge">RUN ALPHA</span>
          <span class="desk-run-date">${this.escapeHtml(goals?.dateKey || '--')}</span>
        </div>

        <div class="desk-run-title">今日目标</div>
        <div class="desk-run-list">
          ${goalItems.length ? goalItems.map((g) => `
            <div class="desk-run-row">
              <span>${g.completed ? '✅' : '⬜'} ${this.escapeHtml(g.title)}</span>
              <span class="desk-run-muted">${this.escapeHtml(g.description || '')}</span>
            </div>
          `).join('') : '<div class="desk-run-empty">暂无目标</div>'}
        </div>

        <div class="desk-run-title">稳定性</div>
        <div class="desk-run-list">
          <div class="desk-run-row"><span>连续无强平</span><span class="desk-run-muted">${Number(stats?.streakNoLiquidation || 0)}</span></div>
          <div class="desk-run-row"><span>连续无违规</span><span class="desk-run-muted">${Number(stats?.streakNoViolation || 0)}</span></div>
        </div>

        <div class="desk-run-title">最近 Run</div>
        <div class="desk-run-list">
          ${historyItems.length ? historyItems.map((r) => `
            <div class="desk-run-row">
              <span>${this.escapeHtml(String(r.id).slice(0, 8))}</span>
              <span class="desk-run-muted">${this.escapeHtml(String(r.grade || '-'))} · ${Number(r.score || 0)}</span>
            </div>
          `).join('') : '<div class="desk-run-empty">暂无历史</div>'}
        </div>

        <div class="desk-run-actions">
          <button class="desk-run-btn" data-run-action="open">打开 Run 面板</button>
          <button class="desk-run-btn is-ghost" data-run-action="profile">职业档案</button>
          <button class="desk-run-btn is-ghost" data-run-action="refresh">刷新</button>
        </div>
      `;

      widget.addEventListener('click', async (event) => {
        const actionEl = event.target.closest('[data-run-action]');
        if (!actionEl) return;
        const action = actionEl.dataset.runAction;
        if (action === 'open') {
          if (window.RunPanel) {
            window.RunPanel.show();
          } else {
            window.GameUI?.showToast?.('Run 面板未加载');
          }
        } else if (action === 'profile') {
          await this.showRunProfile();
        } else if (action === 'refresh') {
          await this.renderRunWidget(true);
        }
      });
    } catch (error) {
      if (token !== this.runWidgetRequestToken || !this.runWidgetEl) {
        return;
      }
      widget.innerHTML = `
        <div class="desk-run-error">
          <div class="desk-run-error-title">Run 概览加载失败</div>
          <div class="desk-run-error-msg">${this.escapeHtml(error.message)}</div>
          <button class="desk-run-btn is-ghost" data-run-action="retry">重试</button>
        </div>
      `;
      widget.addEventListener('click', async (event) => {
        const actionEl = event.target.closest('[data-run-action]');
        if (!actionEl) return;
        if (actionEl.dataset.runAction === 'retry') {
          await this.renderRunWidget(true);
        }
      });
    }
  }

  async showRunProfile() {
    const styleName = (id) => {
      if (id === 'discipline') return '守纪风控流';
      if (id === 'trend') return '趋势跟随流';
      if (id === 'precision') return '低频狙击流';
      if (id === 'volatility') return '波动防御流';
      if (id === 'recovery') return '恢复应急流';
      return id ? String(id) : '';
    };

    const examName = (id) => {
      if (id === 'exam_basic_operator') return '初级操盘考核';
      if (id === 'exam_risk') return '风控考核';
      if (id === 'exam_trend') return '趋势考核';
      if (id === 'exam_recovery') return '恢复考核';
      return id ? String(id) : '';
    };

    const [profile, weekly] = await Promise.all([
      this.fetchJsonWithGuest('/api/run/profile'),
      this.fetchJsonWithGuest('/api/run/weekly-goals')
    ]);

    const mastery = profile?.styleMastery || {};
    const masteryRows = Object.entries(mastery)
      .map(([k, v]) => {
        const level = Number(v?.level || 1);
        const xp = Number(v?.xp || 0);
        return `<div class="desk-run-row"><span>${this.escapeHtml(styleName(k))}</span><span class="desk-run-muted">Lv${level} · XP ${xp}</span></div>`;
      })
      .join('');

    const exams = profile?.careerExams || {};
    const examRows = Object.entries(exams)
      .map(([k, v]) => {
        const passed = v?.passed === true;
        return `<div class="desk-run-row"><span>${passed ? '✅' : '⬜'} ${this.escapeHtml(examName(k))}</span><span class="desk-run-muted">${passed ? '已通过' : '未通过'}</span></div>`;
      })
      .join('');

    const weekGoals = Array.isArray(weekly?.goals) ? weekly.goals.slice(0, 6) : [];
    const styleDist = profile?.styleDistributionLast10 && typeof profile.styleDistributionLast10 === 'object' && !Array.isArray(profile.styleDistributionLast10)
      ? profile.styleDistributionLast10
      : {};
    const distRows = Object.entries(styleDist)
      .sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))
      .map(([k, v]) => `<div class="desk-run-row"><span>${this.escapeHtml(styleName(k))}</span><span class="desk-run-muted">${Number(v || 0)} 局</span></div>`)
      .join('');
    const mistakes = Array.isArray(profile?.mistakeTop) ? profile.mistakeTop : [];
    const mistakeRows = mistakes
      .map((m) => `<div class="desk-run-row"><span>${this.escapeHtml(String(m?.tag || ''))}</span><span class="desk-run-muted">${Number(m?.count || 0)}</span></div>`)
      .join('');
    const bestFinale = profile?.bestFinale && typeof profile.bestFinale === 'object' && !Array.isArray(profile.bestFinale) ? profile.bestFinale : null;
    const bestFinaleRow = bestFinale
      ? `<div class="desk-run-row"><span>${this.escapeHtml(String(bestFinale.templateName || bestFinale.templateId || ''))}</span><span class="desk-run-muted">${this.escapeHtml(String(bestFinale.grade || ''))} · ${Number(bestFinale.score || 0)}</span></div>`
      : '';
    const bestWeek = profile?.bestWeekStability && typeof profile.bestWeekStability === 'object' && !Array.isArray(profile.bestWeekStability) ? profile.bestWeekStability : null;
    const streakNoVio = Number(profile?.bestNoViolationStreak || 0);
    const streakNoLiq = Number(profile?.bestNoLiquidationStreak || 0);

    const content = `
      <div class="desk-run-list">
        <div class="desk-run-title">本周目标</div>
        ${weekGoals.length ? weekGoals.map((g) => `
          <div class="desk-run-row">
            <span>${g.completed ? '✅' : '⬜'} ${this.escapeHtml(g.title)}</span>
            <span class="desk-run-muted">${this.escapeHtml(g.description || '')}</span>
          </div>
        `).join('') : '<div class="desk-run-empty">暂无周目标</div>'}
      </div>

      <div class="desk-run-list">
        <div class="desk-run-title">流派熟练度</div>
        ${masteryRows || '<div class="desk-run-empty">暂无数据</div>'}
      </div>

      <div class="desk-run-list">
        <div class="desk-run-title">收官与稳定</div>
        ${bestFinaleRow || '<div class="desk-run-empty">暂无最佳收官局</div>'}
        ${bestWeek ? `<div class="desk-run-row"><span>本周稳定</span><span class="desk-run-muted">无违规 ${Number(bestWeek.noViolation || 0)}/${Number(bestWeek.runs || 0)} · 无强平 ${Number(bestWeek.noLiquidation || 0)}/${Number(bestWeek.runs || 0)}</span></div>` : ''}
        <div class="desk-run-row"><span>无违规最长</span><span class="desk-run-muted">${Number.isFinite(streakNoVio) ? streakNoVio : 0} 局</span></div>
        <div class="desk-run-row"><span>无强平最长</span><span class="desk-run-muted">${Number.isFinite(streakNoLiq) ? streakNoLiq : 0} 局</span></div>
      </div>

      <div class="desk-run-list">
        <div class="desk-run-title">近 10 局风格</div>
        ${distRows || '<div class="desk-run-empty">暂无数据</div>'}
      </div>

      <div class="desk-run-list">
        <div class="desk-run-title">常见败因</div>
        ${mistakeRows || '<div class="desk-run-empty">暂无数据</div>'}
      </div>

      <div class="desk-run-list">
        <div class="desk-run-title">阶段考试</div>
        ${examRows || '<div class="desk-run-empty">暂无数据</div>'}
      </div>
    `;

    window.SidePanel.show({
      title: '职业档案',
      content
    });
  }

  /**
   * 进入场景时更新背景和初始化组件
   */
  async onEnter() {
    await super.onEnter();

    // 根据职级更新背景
    const state = window.GameState.get();
    const position = state.user?.position || 'apprentice';

    const bgMap = {
      'apprentice': '/assets/scenes/scene_desk_apprentice.png',
      'trader': '/assets/scenes/scene_desk_trader.png',
      'strategist': '/assets/scenes/scene_desk_trader.png',
      'team_leader': '/assets/scenes/scene_desk_trader.png',
      'partner': '/assets/scenes/scene_partner_office.png'
    };

    this.backgroundImage = bgMap[position] || bgMap['apprentice'];

    if (this.container) {
      const bg = this.container.querySelector('.scene-background');
      if (bg) {
        bg.style.backgroundImage = `url('${this.backgroundImage}')`;
      }
    }

    try {
      this.renderMarketDayWidget(false);
    } catch(e) {
      console.error('[DeskScene] renderMarketDayWidget error:', e);
    }
    
    try {
      this.renderNewsTicker();
    } catch(e) {
      console.error('[DeskScene] renderNewsTicker error:', e);
    }

    try {
      this.renderRunWidget(false);
    } catch (e) {
      console.error('[DeskScene] renderRunWidget error:', e);
    }
  }

  onLeave() {
    super.onLeave();
    this.marketDayRequestToken += 1;
    this.runWidgetRequestToken += 1;
    this.removeMarketDayWidget();
    this.removeNewsTicker();
    this.removeRunWidget();
  }
}

window.DeskScene = DeskScene;
