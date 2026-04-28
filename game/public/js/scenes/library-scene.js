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

    this.libraryTerminalState = null;
    this.libraryTerminalRequestToken = 0;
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
  showTutorials() {
    const tutorials = [
      { id: 'basics', name: '期货基础', progress: 80 },
      { id: 'technical', name: '技术分析', progress: 45 },
      { id: 'strategy', name: '策略开发', progress: 0 },
      { id: 'risk', name: '风险管理', progress: 0 }
    ];

    let html = '<div class="tutorial-list" id="library-tutorials-container">';
    tutorials.forEach(t => {
      html += `
        <div class="tutorial-item ${t.locked ? 'locked' : ''}" data-id="${t.id}" style="cursor: ${t.locked ? 'not-allowed' : 'pointer'}; border: 1px solid #333; padding: 10px; margin-bottom: 10px; border-radius: 4px; display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.05);">
          <div class="tutorial-name">
            ${t.locked ? '🔒' : '📕'} ${t.name}
          </div>
          ${!t.locked ? `
            <div class="tutorial-progress" style="display: flex; align-items: center; gap: 10px;">
              <div class="progress-bar" style="width: 100px; height: 6px; background: #333; border-radius: 3px; overflow: hidden;">
                <div class="progress-fill" style="width: ${t.progress}%; height: 100%; background: #1890ff;"></div>
              </div>
              <span class="progress-text" style="font-size: 12px; color: #888;">${t.progress}%</span>
            </div>
          ` : '<div class="tutorial-locked" style="font-size: 12px; color: #666;">需要更高职级</div>'}
        </div>
      `;
    });
    html += '</div>';

    window.SidePanel.show({
      title: '📚 教程书籍',
      content: html
    });

    // 绑定点击事件
    setTimeout(() => {
      const container = document.getElementById('library-tutorials-container');
      if (container) {
        container.querySelectorAll('.tutorial-item:not(.locked)').forEach(item => {
          item.addEventListener('click', async () => {
            const id = item.dataset.id;
            const t = tutorials.find(x => x.id === id);
            
            // 充实教程的具体内容
            const contentMap = {
              'basics': '期货基础包含了合约乘数、保证金制度、交割等基本概念。\n\n学习重点：\n1. 什么是保证金交易\n2. 做多与做空的机制\n3. 强平与爆仓的风险',
              'technical': '技术分析主要通过研究历史价格和交易量来预测未来走势。\n\n常用指标：\n1. K线图与形态分析\n2. 均线系统 (MA)\n3. MACD与RSI指标',
              'strategy': '策略开发需要将交易理念转化为可执行的规则。\n\n核心步骤：\n1. 确定入场与出场信号\n2. 设定止损与止盈参数\n3. 回测与优化参数',
              'risk': '风险管理是交易中最重要的环节，决定了你能活多久。\n\n基本原则：\n1. 单笔亏损不超过总资金2%\n2. 严格执行止损\n3. 避免重仓与频繁交易'
            };

            await window.GameUI.showDialog({
              title: `阅读: ${t.name}`,
              content: contentMap[t.id] || `这是《${t.name}》的详细阅读内容。`,
              buttons: [{ text: '学到了', value: 'ok', class: 'primary' }]
            });
          });
        });
      }
    }, 100);
  }

  /**
   * 显示测验
   */
  async showQuiz() {
    const value = await window.GameUI.showDialog({
      avatar: '💻',
      content: '知识测验系统\n\n完成教程后可以在这里测试你的学习成果。',
      buttons: [{ text: '开始测验', value: 'start', class: 'primary' }, { text: '稍后', value: 'later' }]
    });

    if (value === 'start') {
      window.SidePanel.show({
        title: '📝 知识测验',
        content: `
          <div style="padding: 20px;">
            <h3 style="margin-top:0; color:#fff;">第一题：什么是滑点？</h3>
            <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 15px;" id="quiz-options">
              <button class="dialog-btn" style="text-align: left; padding: 10px;" data-correct="false">A. 鼠标滑了一下点错了</button>
              <button class="dialog-btn" style="text-align: left; padding: 10px;" data-correct="true">B. 下单价格与实际成交价格的差异</button>
              <button class="dialog-btn" style="text-align: left; padding: 10px;" data-correct="false">C. 行情图表卡顿</button>
            </div>
          </div>
        `
      });

      setTimeout(() => {
        const options = document.querySelectorAll('#quiz-options button');
        options.forEach(btn => {
          btn.addEventListener('click', () => {
            const isCorrect = btn.dataset.correct === 'true';
            window.GameUI.showToast(isCorrect ? '回答正确！' : '回答错误，请再接再厉。');
            if (isCorrect) window.SidePanel.hide();
          });
        });
      }, 100);
    }
  }

  /**
   * 显示市场新闻
   */
  async showNews() {
    window.SidePanel.show({
      title: '🧭 资料检索终端',
      content: '<div class="side-panel-loading">正在加载资料索引...</div>'
    });

    try {
      const [marketResult, dayResult] = await Promise.all([
        window.GameAPI.getMarket(),
        window.GameAPI.getMarketDay().catch(() => null)
      ]);

      const marketCodes = (marketResult.varieties || [])
        .map((v) => (v.code || '').toUpperCase())
        .filter(Boolean);
      const opportunityCodes = (dayResult?.data?.opportunities || [])
        .map((item) => (item.code || '').toUpperCase())
        .filter(Boolean);
      const codeOptions = [...new Set([...opportunityCodes, ...marketCodes, 'RB'])].slice(0, 8);

      this.libraryTerminalState = {
        selectedCode: codeOptions[0] || 'RB',
        codeOptions,
        filter: 'all',
        marketResult,
        dayData: dayResult?.data || null,
        payload: null
      };

      await this.refreshLibraryTerminal(true);
    } catch (error) {
      console.error('加载资料终端失败:', error);
      window.SidePanel.show({
        title: '🧭 资料检索终端',
        content: '<div class="empty-tasks">无法加载资料索引，请稍后重试</div>'
      });
    }
  }

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async refreshLibraryTerminal(forceFetch = false) {
    if (!this.libraryTerminalState) return;

    const token = ++this.libraryTerminalRequestToken;
    const state = this.libraryTerminalState;

    if (forceFetch || !state.payload) {
      const result = await window.GameAPI.getLibraryInfo({ code: state.selectedCode });
      if (!result?.success || !result?.data) {
        throw new Error(result?.error || '资料数据返回异常');
      }
      if (token !== this.libraryTerminalRequestToken) return;
      state.payload = result.data;
    }

    this.renderLibraryTerminal();
  }

  renderLibraryTerminal() {
    if (!this.libraryTerminalState) return;
    const state = this.libraryTerminalState;
    const payload = state.payload || { contracts: [], fees: [], risks: [] };
    const selectedCode = state.selectedCode;
    const filter = state.filter || 'all';

    const marketItem = (state.marketResult?.varieties || []).find((v) => (v.code || '').toUpperCase() === selectedCode);
    const hints = (state.dayData?.opportunities || []).filter((item) => (item.code || '').toUpperCase() === selectedCode).slice(0, 2);

    const codeSwitcher = state.codeOptions.map((code) => {
      const active = code === selectedCode ? 'active' : '';
      return `<button class="library-code-btn ${active}" data-lib-code="${this.escapeHtml(code)}">${this.escapeHtml(code)}</button>`;
    }).join('');

    const filterTabs = [
      { key: 'all', label: '全部' },
      { key: 'contracts', label: '合约规则' },
      { key: 'fees', label: '手续费' },
      { key: 'risks', label: '风险提示' }
    ].map((item) => {
      const active = filter === item.key ? 'active' : '';
      return `<button class="library-filter-btn ${active}" data-lib-filter="${item.key}">${item.label}</button>`;
    }).join('');

    const contractsHtml = (payload.contracts || []).map((item) => `
      <div class="library-info-card">
        <div class="library-info-title">${this.escapeHtml(item.code)} · ${this.escapeHtml(item.name)} <span>${this.escapeHtml(item.exchange)}</span></div>
        <div class="library-info-grid">
          <div><label>合约单位</label><p>${this.escapeHtml(item.contractSize)}</p></div>
          <div><label>最小变动</label><p>${this.escapeHtml(item.tickSize)}</p></div>
          <div><label>涨跌停</label><p>${this.escapeHtml(item.limitMove)}</p></div>
          <div><label>交易时段</label><p>${this.escapeHtml(item.session)}</p></div>
        </div>
      </div>
    `).join('');

    const feesHtml = (payload.fees || []).map((item) => `
      <div class="library-info-card">
        <div class="library-info-title">${this.escapeHtml(item.code)} 手续费参考</div>
        <div class="library-info-grid compact">
          <div><label>开仓</label><p>${this.escapeHtml(item.open)}</p></div>
          <div><label>平仓</label><p>${this.escapeHtml(item.close)}</p></div>
          <div><label>平今</label><p>${this.escapeHtml(item.closeToday)}</p></div>
          <div><label>提示</label><p>${this.escapeHtml(item.note)}</p></div>
        </div>
      </div>
    `).join('');

    const risksHtml = (payload.risks || []).map((item) => `
      <div class="library-risk-card level-${this.escapeHtml(item.level)}">
        <div class="library-risk-head">
          <strong>${this.escapeHtml(item.title)}</strong>
          <span>${this.escapeHtml(item.level)}</span>
        </div>
        <p class="library-risk-line"><label>触发信号：</label>${this.escapeHtml(item.signal)}</p>
        <p class="library-risk-line"><label>建议动作：</label>${this.escapeHtml(item.action)}</p>
      </div>
    `).join('');

    const hintsHtml = hints.map((item) => `
      <div class="library-hint-item">
        <span>${this.escapeHtml(item.code)} ${item.direction === 'short' ? '看空' : '看多'}</span>
        <p>${this.escapeHtml(item.reason)}</p>
      </div>
    `).join('');

    const showContracts = filter === 'all' || filter === 'contracts';
    const showFees = filter === 'all' || filter === 'fees';
    const showRisks = filter === 'all' || filter === 'risks';

    const content = `
      <div class="library-terminal">
        <div class="library-terminal-top">
          <div class="library-code-switcher">${codeSwitcher}</div>
          <div class="library-filter-tabs">${filterTabs}</div>
        </div>
        <div class="library-market-quick">
          <div class="library-market-title">${this.escapeHtml(selectedCode)} 实时概览</div>
          <div class="library-market-meta">
            <span>价格：${marketItem ? Number(marketItem.price || 0).toFixed(2) : '--'}</span>
            <span>涨跌：${marketItem ? `${marketItem.change >= 0 ? '+' : ''}${Number(marketItem.change || 0).toFixed(2)}%` : '--'}</span>
          </div>
        </div>
        ${hintsHtml ? `
          <div class="library-hint-box">
            <div class="library-hint-title">关联机会提示</div>
            ${hintsHtml}
          </div>` : ''
        }
        ${showContracts ? `<section><h4>合约规则</h4>${contractsHtml || '<div class="library-empty">暂无合约信息</div>'}</section>` : ''}
        ${showFees ? `<section><h4>手续费参考</h4>${feesHtml || '<div class="library-empty">暂无手续费信息</div>'}</section>` : ''}
        ${showRisks ? `<section><h4>风险提示</h4>${risksHtml || '<div class="library-empty">暂无风险提示</div>'}</section>` : ''}
      </div>
    `;

    const sidePanel = document.getElementById('side-panel');
    const contentEl = sidePanel?.querySelector('.side-panel-content');
    if (!contentEl) return;

    contentEl.innerHTML = content;
    contentEl.onclick = async (event) => {
      const codeBtn = event.target.closest('[data-lib-code]');
      if (codeBtn) {
        const code = (codeBtn.dataset.libCode || '').toUpperCase();
        if (code && code !== this.libraryTerminalState.selectedCode) {
          this.libraryTerminalState.selectedCode = code;
          this.libraryTerminalState.filter = 'all';
          contentEl.innerHTML = '<div class="side-panel-loading">正在切换资料...</div>';
          try {
            await this.refreshLibraryTerminal(true);
          } catch (error) {
            contentEl.innerHTML = '<div class="empty-tasks">切换失败，请重试</div>';
          }
        }
        return;
      }

      const filterBtn = event.target.closest('[data-lib-filter]');
      if (filterBtn) {
        const nextFilter = filterBtn.dataset.libFilter || 'all';
        this.libraryTerminalState.filter = nextFilter;
        this.renderLibraryTerminal();
      }
    };
  }
}

window.LibraryScene = LibraryScene;
