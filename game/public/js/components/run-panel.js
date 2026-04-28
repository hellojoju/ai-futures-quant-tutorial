window.RunPanel = {
  overlay: null,
  state: {
    runId: null,
    runDifficulty: 'rookie',
    totalContracts: 4,
    completedContracts: 0,
    attempts: [],
    settlement: null,
    style: {
      lockedId: null
    },
    overview: {
      goals: null,
      stats: null,
      history: null
    },
    current: {
      dealId: null,
      template: null,
      templateVersion: null,
      attemptId: null
    },
    choice: null,
    cardsById: {}
  },

  async initContent() {
    if (this._contentLoaded) return;
    const res = await fetch('/api/run/content/cards', { credentials: 'include' });
    const json = await res.json();
    const cards = json?.data?.cards || [];
    this.state.cardsById = Object.fromEntries(cards.map((c) => [String(c.id), c]));
    this._contentLoaded = true;
  },

  async show() {
    if (this.overlay) return;
    await this.initContent();

    const overlay = document.createElement('div');
    overlay.className = 'run-panel-overlay';
    overlay.innerHTML = `
      <div class="run-panel-backdrop"></div>
      <div class="run-panel">
        <div class="run-panel-header">
          <div>
            <div class="run-panel-title">🎮 Run 挑战（短局）</div>
            <div class="run-panel-subtitle" id="run-panel-subtitle">未开始</div>
          </div>
          <div class="run-panel-actions">
            <button class="run-panel-btn is-ghost" id="run-panel-reset">重开</button>
            <button class="run-panel-btn" id="run-panel-close">关闭</button>
          </div>
        </div>
        <div class="run-panel-body">
          <div class="run-panel-left">
            <div class="run-card">
              <div class="run-card-header">
                <div class="run-card-title">当前合同</div>
                <div class="run-card-meta" id="run-contract-meta">--</div>
              </div>
              <div class="run-card-content" id="run-contract-content">
                <div class="run-empty">点击“开始 Run”开始挑战。</div>
              </div>
              <div class="run-card-footer" id="run-contract-actions">
                <button class="run-panel-btn is-primary" id="run-start-btn">开始 Run</button>
              </div>
            </div>

            <div class="run-card">
              <div class="run-card-header">
                <div class="run-card-title">本关结算</div>
                <div class="run-card-meta" id="run-settlement-meta">服务端自动</div>
              </div>
              <div class="run-card-content" id="run-settlement-content"></div>
              <div class="run-card-footer">
                <button class="run-panel-btn is-primary" id="run-finish-auto" disabled>结算本关</button>
              </div>
            </div>
          </div>

          <div class="run-panel-right">
            <div class="run-card">
              <div class="run-card-header">
                <div class="run-card-title">Run 概览</div>
                <div class="run-card-meta" id="run-overview-meta">--</div>
              </div>
              <div class="run-card-content" id="run-overview-content">
                <div class="run-empty">加载中...</div>
              </div>
            </div>

            <div class="run-card">
              <div class="run-card-header">
                <div class="run-card-title">三选一</div>
                <div class="run-card-meta" id="run-choice-meta">--</div>
              </div>
              <div class="run-card-content" id="run-choice-content">
                <div class="run-empty">结算后出现选牌。</div>
              </div>
            </div>

            <div class="run-card">
              <div class="run-card-header">
                <div class="run-card-title">Run 记录</div>
                <div class="run-card-meta" id="run-log-meta">--</div>
              </div>
              <div class="run-card-content" id="run-log-content">
                <div class="run-empty">暂无记录。</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    overlay.querySelector('.run-panel-backdrop').addEventListener('click', () => this.hide());
    overlay.querySelector('#run-panel-close').addEventListener('click', () => this.hide());
    overlay.querySelector('#run-panel-reset').addEventListener('click', () => this.resetRun());
    overlay.querySelector('#run-start-btn').addEventListener('click', () => this.startRun());
    overlay.querySelector('#run-finish-auto').addEventListener('click', () => this.finishAttempt(null));

    document.body.appendChild(overlay);
    this.overlay = overlay;
    requestAnimationFrame(() => overlay.classList.add('active'));
    this.render();
    this.refreshOverview();
  },

  hide() {
    if (!this.overlay) return;
    const el = this.overlay;
    el.classList.remove('active');
    setTimeout(() => el.remove(), 150);
    this.overlay = null;
  },

  resetState() {
    this.state.runId = null;
    this.state.completedContracts = 0;
    this.state.attempts = [];
    this.state.current = { dealId: null, template: null, templateVersion: null, attemptId: null };
    this.state.choice = null;
    this.state.settlement = null;
    this.state.style.lockedId = null;
  },

  async resetRun() {
    const runId = this.state.runId;
    this.resetState();
    this.render();
    if (runId) {
      try {
        await fetch(`/api/run/${runId}/finish`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'ABANDONED' })
        });
      } catch (_e) {}
    }
  },

  setSubtitle(text) {
    const el = this.overlay?.querySelector('#run-panel-subtitle');
    if (el) el.textContent = text;
  },

  setContractActionsEnabled(enabled) {
    const autoBtn = this.overlay?.querySelector('#run-finish-auto');
    if (autoBtn) autoBtn.disabled = !enabled;
  },

  async startRun() {
    try {
      this.setSubtitle('创建 Run 中...');
      const res = await fetch('/api/run/start', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seed: `ui-${Date.now()}`,
          difficulty: this.state.runDifficulty,
          metadata: { mode: 'beta', runPlan: { totalContracts: this.state.totalContracts, completedContracts: 0 } }
        })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || '创建 Run 失败');
      this.state.runId = json.data.id;
      this.state.completedContracts = 0;
      this.state.attempts = [];
      this.state.choice = null;
      await this.nextContract();
    } catch (e) {
      window.GameUI?.showToast?.(String(e?.message || e));
      this.setSubtitle('创建失败');
    } finally {
      this.refreshOverview();
      this.render();
    }
  },

  async nextContract() {
    if (!this.state.runId) return;
    this.setSubtitle('抽取下一合同...');
    this.setContractActionsEnabled(false);
    this.state.choice = null;
    this.state.current.attemptId = null;
    this.state.settlement = null;

    const res = await fetch(`/api/run/${this.state.runId}/next-contract`, { credentials: 'include' });
    const json = await res.json();
    if (!json?.success) throw new Error(json?.error || '获取下一合同失败');

    this.state.current.dealId = json.data.dealId;
    this.state.current.template = json.data.template;
    this.state.current.templateVersion = json.data.templateVersion;

    const start = await fetch(`/api/run/${this.state.runId}/contract/${this.state.current.template.id}/start`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params: { source: 'run-panel' }, templateVersion: this.state.current.templateVersion })
    });
    const startJson = await start.json();
    if (!startJson?.success) throw new Error(startJson?.error || '开始合同失败');
    this.state.current.attemptId = startJson.data.id;
    this.setContractActionsEnabled(true);
    this.setSubtitle(`进行中：第 ${this.state.completedContracts + 1}/${this.state.totalContracts} 关`);
    this.render();
  },

  async finishAttempt(passed) {
    if (!this.state.runId || !this.state.current.attemptId) return;
    try {
      this.setSubtitle('结算中...');
      this.setContractActionsEnabled(false);

      const res = await fetch(`/api/run/${this.state.runId}/contract/${this.state.current.attemptId}/finish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passed,
          scoreBreakdown: { explain: { notes: ['run-panel'] } },
          runtimeSummary: { contractId: this.state.current.template?.id, name: this.state.current.template?.name, source: 'run-panel-auto' }
        })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || '结算失败');

      this.state.attempts.push({
        templateId: this.state.current.template?.id,
        name: this.state.current.template?.name,
        passed: json.data.passed,
        score: json.data.score,
        breakdown: json.data.scoreBreakdown,
        postmortem: json.data.runtimeSummary?.postmortem || null
      });
      const explain = json.data?.scoreBreakdown?.explain && typeof json.data.scoreBreakdown.explain === 'object'
        ? json.data.scoreBreakdown.explain
        : {};
      const styleId = json.data?.runtimeSummary?.style?.primaryStyleId ? String(json.data.runtimeSummary.style.primaryStyleId) : null;
      if (!this.state.style.lockedId && this.state.completedContracts === 0 && styleId) {
        this.state.style.lockedId = styleId;
      }
      this.state.settlement = {
        passed: json.data.passed,
        score: json.data.score,
        grade: json.data.grade,
        styleId,
        explain,
        postmortem: json.data.runtimeSummary?.postmortem || null
      };

      const choiceRes = await fetch(`/api/run/${this.state.runId}/next-choice`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: this.state.current.attemptId })
      });
      const choiceJson = await choiceRes.json();
      if (!choiceJson?.success) throw new Error(choiceJson?.error || '生成选牌失败');
      this.state.choice = choiceJson.data;
      this.setSubtitle('请选择一张卡');
    } catch (e) {
      window.GameUI?.showToast?.(String(e?.message || e));
      this.setSubtitle('结算失败');
    } finally {
      this.refreshOverview();
      this.render();
    }
  },

  renderSettlement() {
    const contentEl = this.overlay?.querySelector('#run-settlement-content');
    const metaEl = this.overlay?.querySelector('#run-settlement-meta');
    if (!contentEl || !metaEl) return;

    if (!this.state.runId || !this.state.current.template) {
      metaEl.textContent = '服务端自动';
      contentEl.innerHTML = '<div class="run-empty">开仓/平仓后，点击“结算本关”。系统会基于真实成交自动算分。</div>';
      return;
    }

    const settlement = this.state.settlement;
    if (!settlement) {
      metaEl.textContent = `第 ${this.state.completedContracts + 1}/${this.state.totalContracts} 关`;
      contentEl.innerHTML = `
        <div class="run-settlement-hint">准备就绪：完成交易后点击右下角的“结算本关”。</div>
        <div class="run-settlement-sub">结算项：回撤 / 次数 / 止损 / 强平 / 违规 / 得分</div>
      `;
      return;
    }

    const explain = settlement.explain && typeof settlement.explain === 'object' ? settlement.explain : {};
    const dd = Number(explain.maxDrawdown || 0);
    const trades = Number(explain.trades || 0);
    const hadStopLoss = Boolean(explain.hadStopLoss);
    const liquidated = Boolean(explain.liquidated);
    const violations = Number(explain.violationsCount || 0);
    const score = Number(settlement.score || 0);
    const grade = settlement.grade ? String(settlement.grade) : '-';
    const result = settlement.passed ? '通过' : '失败';
    const post = settlement.postmortem && typeof settlement.postmortem === 'object' ? settlement.postmortem : null;
    const postLines = Array.isArray(post?.lines) ? post.lines : [];
    const lockedId = this.state.style.lockedId;
    const heldText = (() => {
      if (!lockedId) return '';
      if (!settlement.styleId) return '';
      if (settlement.styleId === lockedId) return `你守住了：${styleName(lockedId)}`;
      return `你开始偏离：${styleName(lockedId)} → ${styleName(settlement.styleId)}`;
    })();

    metaEl.textContent = `${result} · ${grade} · ${score}`;
    contentEl.innerHTML = `
      <div class="run-settlement-summary">
        <div class="run-settlement-pill ${settlement.passed ? 'is-pass' : 'is-fail'}">${result}</div>
        <div class="run-settlement-pill">${grade}</div>
        <div class="run-settlement-pill">${score}</div>
      </div>
      ${heldText ? `<div class="run-settlement-held" id="run-style-held">${escapeHtml(heldText)}</div>` : ''}
      <div class="run-settlement-grid">
        <div class="run-settlement-row"><span>最大回撤</span><span class="run-settlement-muted">${dd}</span></div>
        <div class="run-settlement-row"><span>交易次数</span><span class="run-settlement-muted">${trades}</span></div>
        <div class="run-settlement-row"><span>已设止损</span><span class="run-settlement-muted">${hadStopLoss ? '是' : '否'}</span></div>
        <div class="run-settlement-row"><span>发生强平</span><span class="run-settlement-muted">${liquidated ? '是' : '否'}</span></div>
        <div class="run-settlement-row"><span>违规次数</span><span class="run-settlement-muted">${violations}</span></div>
      </div>
      ${postLines.length ? `<div class="run-settlement-post">${escapeHtml(postLines.join(' '))}</div>` : ''}
    `;
  },

  async pickCard(item) {
    if (!this.state.choice?.dealId) return;
    try {
      this.setSubtitle('确认选牌...');
      const res = await fetch(`/api/run/${this.state.runId}/choice`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardId: item.cardId,
          cardType: item.cardType,
          level: item.level,
          source: 'run-panel',
          dealId: this.state.choice.dealId
        })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || '选牌失败');

      this.state.completedContracts += 1;
      this.state.choice = null;
      this.state.current.attemptId = null;

      if (this.state.completedContracts >= this.state.totalContracts) {
        await this.finishRun();
      } else {
        await this.nextContract();
      }
    } catch (e) {
      window.GameUI?.showToast?.(String(e?.message || e));
      this.setSubtitle('选牌失败');
      this.render();
    }
  },

  async finishRun() {
    const avg = this.state.attempts.length
      ? Math.round(this.state.attempts.reduce((sum, a) => sum + Number(a.score || 0), 0) / this.state.attempts.length)
      : 0;

    const styleName = (id) => {
      if (id === 'discipline') return '守纪风控流';
      if (id === 'trend') return '趋势跟随流';
      if (id === 'precision') return '低频狙击流';
      if (id === 'volatility') return '波动防御流';
      if (id === 'recovery') return '恢复应急流';
      return id ? String(id) : '';
    };

    const failureName = (tag) => {
      if (tag === 'liquidated') return '强平';
      if (tag === 'violation') return '违规';
      if (tag === 'no_trade') return '零交易';
      if (tag === 'no_stoploss') return '未设止损';
      if (tag === 'drawdown') return '回撤失守';
      if (tag === 'overtrade') return '过度交易';
      if (tag === 'tilt') return '亏损后上头';
      return tag ? String(tag) : '';
    };

    const res = await fetch(`/api/run/${this.state.runId}/finish`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'FINISHED'
      })
    });
    const json = await res.json();
    if (!json?.success) throw new Error(json?.error || 'Run 结算失败');
    const runSummary = json?.data?.summary;
    if (runSummary?.keyMistakes?.length || runSummary?.bestActions?.length) {
      const mistakes = Array.isArray(runSummary.keyMistakes) ? runSummary.keyMistakes.slice(0, 2).join(' / ') : '';
      const best = Array.isArray(runSummary.bestActions) ? runSummary.bestActions.slice(0, 2).join(' / ') : '';
      const hint = [mistakes ? `失误：${mistakes}` : '', best ? `动作：${best}` : ''].filter(Boolean).join(' · ');
      const style = runSummary?.primaryStyleId ? `打法：${styleName(runSummary.primaryStyleId)}` : '';
      const fail = runSummary?.failureTagTop ? `主败因：${failureName(runSummary.failureTagTop)}` : '';
      const recommend = runSummary?.recommendedStyleId ? `下局建议：${styleName(runSummary.recommendedStyleId)}` : '';
      const hook = runSummary?.nextHook ? String(runSummary.nextHook) : '';
      const extra = [hint, style, fail, recommend, hook].filter(Boolean).join(' · ');
      this.setSubtitle(`Run 结束：平均分 ${avg}${extra ? ` · ${extra}` : ''}`);
    } else {
      this.setSubtitle(`Run 结束：平均分 ${avg}`);
    }
    await this.refreshOverview();
  },

  renderContract() {
    const metaEl = this.overlay.querySelector('#run-contract-meta');
    const contentEl = this.overlay.querySelector('#run-contract-content');
    const actionsEl = this.overlay.querySelector('#run-contract-actions');

    if (!this.state.runId) {
      metaEl.textContent = '--';
      contentEl.innerHTML = '<div class="run-empty">点击“开始 Run”开始挑战。</div>';
      actionsEl.innerHTML = '<button class="run-panel-btn is-primary" id="run-start-btn">开始 Run</button>';
      actionsEl.querySelector('#run-start-btn').addEventListener('click', () => this.startRun());
      return;
    }

    const t = this.state.current.template;
    if (!t) {
      metaEl.textContent = `Run ${this.state.runId.slice(0, 8)} · ${this.state.completedContracts}/${this.state.totalContracts}`;
      contentEl.innerHTML = '<div class="run-empty">加载合同中...</div>';
      actionsEl.innerHTML = '<div class="run-hint">等待合同发放</div>';
      return;
    }

    metaEl.textContent = `第 ${this.state.completedContracts + 1}/${this.state.totalContracts} 关`;
    const dramaLabel = (() => {
      const d = t.drama ? String(t.drama) : '';
      if (d === 'setup') return '立打法';
      if (d === 'temptation') return '诱惑';
      if (d === 'shock') return '冲击';
      if (d === 'finale') return '毕业考';
      return '';
    })();
    if (dramaLabel) {
      metaEl.textContent = `第 ${this.state.completedContracts + 1}/${this.state.totalContracts} 关 · ${dramaLabel}`;
    }
    const objectiveText = t.objective?.type === 'survive'
      ? `存活 + 最大回撤 ≤ ${t.objective?.maxDrawdown}`
      : `收益 ≥ ${t.objective?.targetPnl} 且最大回撤 ≤ ${t.objective?.maxDrawdown}`;
    const lockedId = this.state.style.lockedId;
    const advice = lockedId
      ? {
          title: `当前打法：${styleName(lockedId)}`,
          reason: styleRewardText(lockedId),
          hint: styleTabooText(lockedId),
          risk: styleRiskText(lockedId, t?.drama)
        }
      : buildStyleAdviceFromTemplate(t);
    contentEl.innerHTML = `
      <div class="run-contract-name">${t.name}</div>
      <div class="run-advice" id="run-style-advice">
        <div class="run-advice-title">${escapeHtml(advice.title)}</div>
        <div class="run-advice-line">原因：${escapeHtml(advice.reason)}</div>
        <div class="run-advice-line">提示：${escapeHtml(advice.hint)}</div>
        <div class="run-advice-line">风险：${escapeHtml(advice.risk)}</div>
      </div>
      <div class="run-contract-line">目标：${objectiveText}</div>
      <div class="run-contract-line">限制：杠杆 ≤ ${t.constraints?.maxLeverage}，手数 ≤ ${t.constraints?.maxQuantity}</div>
      <div class="run-contract-line">推荐：${toTagText(t.recommendedTags)}</div>
    `;
    actionsEl.innerHTML = '<div class="run-hint">在右侧完成结算后进入选牌。</div>';
  },

  renderChoice() {
    const metaEl = this.overlay.querySelector('#run-choice-meta');
    const contentEl = this.overlay.querySelector('#run-choice-content');

    const choice = this.state.choice;
    if (!choice?.items?.length) {
      metaEl.textContent = '--';
      contentEl.innerHTML = '<div class="run-empty">结算后出现选牌。</div>';
      return;
    }

    metaEl.textContent = `deal ${String(choice.dealId).slice(0, 8)}`;
    const lockedId = this.state.style.lockedId;
    const settlementStyleId = this.state.settlement?.styleId;
    const shouldConfirm = this.state.completedContracts === 0 && lockedId && settlementStyleId;
    const confirmHtml = shouldConfirm
      ? `
        <div class="run-style-confirm" id="run-style-confirm">
          <div class="run-style-confirm-title">你当前更像：${escapeHtml(styleName(lockedId))}</div>
          <div class="run-style-confirm-line">继续这样打，后面更容易过。</div>
          <div class="run-style-confirm-line">如果改打法，buildFit 会下降。</div>
        </div>
      `
      : '';
    contentEl.innerHTML = `${confirmHtml}<div class="run-choice-grid">${choice.items.map((item) => this.renderCardItem(item)).join('')}</div>`;

    contentEl.querySelectorAll('[data-card-pick="1"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cardId = btn.getAttribute('data-card-id');
        const cardType = btn.getAttribute('data-card-type');
        const level = Number(btn.getAttribute('data-card-level') || 1);
        const rarity = btn.getAttribute('data-card-rarity');
        this.pickCard({ cardId, cardType, level, rarity });
      });
    });
  },

  renderCardItem(item) {
    const def = this.state.cardsById?.[String(item.cardId)] || {};
    const name = def.name || item.cardId;
    const desc = def.description || '';
    return `
      <div class="run-choice-item">
        <div class="run-choice-top">
          <div class="run-choice-name">${escapeHtml(name)}</div>
          <div class="run-choice-badges">
            <span class="run-badge">${escapeHtml(item.cardType)}</span>
            <span class="run-badge is-muted">${escapeHtml(item.rarity || 'C')}</span>
            <span class="run-badge is-muted">Lv.${Number(item.level || 1)}</span>
          </div>
        </div>
        <div class="run-choice-desc">${escapeHtml(desc)}</div>
        <button class="run-panel-btn is-primary" data-card-pick="1" data-card-id="${escapeAttr(item.cardId)}" data-card-type="${escapeAttr(item.cardType)}" data-card-level="${escapeAttr(item.level)}" data-card-rarity="${escapeAttr(item.rarity)}">选择</button>
      </div>
    `;
  },

  renderLog() {
    const metaEl = this.overlay.querySelector('#run-log-meta');
    const contentEl = this.overlay.querySelector('#run-log-content');

    if (!this.state.runId) {
      metaEl.textContent = '--';
      contentEl.innerHTML = '<div class="run-empty">未开始。</div>';
      return;
    }

    metaEl.textContent = `Run ${this.state.runId.slice(0, 8)}`;
    if (this.state.attempts.length === 0) {
      contentEl.innerHTML = '<div class="run-empty">暂无记录。</div>';
      return;
    }

    contentEl.innerHTML = this.state.attempts.map((a, idx) => {
      const bd = a.breakdown || {};
      const explain = bd.explain || {};
      const post = a.postmortem && typeof a.postmortem === 'object' ? a.postmortem : null;
      const postLines = Array.isArray(post?.lines) ? post.lines : [];
      const recommendation = Array.isArray(post?.recommendedCardNames) ? post.recommendedCardNames : (Array.isArray(post?.recommendedCardIds) ? post.recommendedCardIds : []);
      return `
        <div class="run-log-item">
          <div class="run-log-title">${idx + 1}. ${escapeHtml(a.name || a.templateId || '合同')}</div>
          <div class="run-log-line">结果：${a.passed ? '通过' : '失败'} · 分数 ${Number(a.score || 0)}</div>
          <div class="run-log-line">回撤 ${Number(explain.maxDrawdown || 0)} · 次数 ${Number(explain.trades || 0)} · 止损 ${explain.hadStopLoss ? '是' : '否'} · 强平 ${explain.liquidated ? '是' : '否'}</div>
          ${postLines.length ? `<div class="run-log-line">${escapeHtml(postLines.join(' '))}</div>` : ''}
          ${recommendation.length ? `<div class="run-log-line">推荐：${escapeHtml(recommendation.join(' / '))}</div>` : ''}
        </div>
      `;
    }).join('');
  },

  async refreshOverview() {
    if (!this.overlay) return;
    try {
      const [goalsRes, statsRes, historyRes] = await Promise.all([
        fetch('/api/run/daily-goals', { credentials: 'include' }),
        fetch('/api/run/stats', { credentials: 'include' }),
        fetch('/api/run/history?limit=10', { credentials: 'include' })
      ]);
      const [goalsJson, statsJson, historyJson] = await Promise.all([
        goalsRes.json().catch(() => null),
        statsRes.json().catch(() => null),
        historyRes.json().catch(() => null)
      ]);
      this.state.overview.goals = goalsJson?.success ? goalsJson.data : null;
      this.state.overview.stats = statsJson?.success ? statsJson.data : null;
      this.state.overview.history = historyJson?.success ? historyJson.data : null;
    } catch (_e) {
      this.state.overview.goals = null;
      this.state.overview.stats = null;
      this.state.overview.history = null;
    }
    this.renderOverview();
  },

  renderOverview() {
    if (!this.overlay) return;
    const meta = this.overlay.querySelector('#run-overview-meta');
    const content = this.overlay.querySelector('#run-overview-content');
    if (!meta || !content) return;

    const goals = this.state.overview.goals;
    const stats = this.state.overview.stats;
    const history = Array.isArray(this.state.overview.history) ? this.state.overview.history : [];

    const dateKey = goals?.dateKey || '--';
    const runsToday = goals?.summary?.runsToday;
    meta.textContent = runsToday != null ? `${dateKey} · 今日 ${runsToday} 局` : dateKey;

    const goalItems = Array.isArray(goals?.goals) ? goals.goals : [];
    const goalHtml = goalItems.length
      ? `<div class="run-overview-section">
          <div class="run-overview-title">今日目标</div>
          ${goalItems.map((g) => `<div class="run-overview-row">
            <span>${g.completed ? '✅' : '⬜'} ${escapeHtml(g.title)}</span>
            <span class="run-overview-muted">${escapeHtml(g.description || '')}</span>
          </div>`).join('')}
        </div>`
      : `<div class="run-empty">暂无目标数据。</div>`;

    const statsHtml = stats
      ? `<div class="run-overview-section">
          <div class="run-overview-title">稳定性</div>
          <div class="run-overview-row"><span>累计局数</span><span class="run-overview-muted">${Number(stats.runsTotal || 0)}</span></div>
          <div class="run-overview-row"><span>连续无强平</span><span class="run-overview-muted">${Number(stats.streakNoLiquidation || 0)}</span></div>
          <div class="run-overview-row"><span>连续无违规</span><span class="run-overview-muted">${Number(stats.streakNoViolation || 0)}</span></div>
        </div>`
      : '';

    const historyHtml = history.length
      ? `<div class="run-overview-section">
          <div class="run-overview-title">最近 Run</div>
          ${history.slice(0, 6).map((r) => `<div class="run-overview-row">
            <span>${escapeHtml(String(r.id).slice(0, 8))}</span>
            <span class="run-overview-muted">${escapeHtml(String(r.grade || '-'))} · ${Number(r.score || 0)}</span>
          </div>`).join('')}
        </div>`
      : '';

    const lockedId = this.state.style.lockedId;
    const styleHud = lockedId
      ? `<div class="run-overview-section" id="run-style-hud">
          <div class="run-overview-title">当前打法</div>
          <div class="run-overview-row"><span>${escapeHtml(styleName(lockedId))}</span><span class="run-overview-muted">常驻</span></div>
          <div class="run-overview-row"><span>奖励</span><span class="run-overview-muted">${escapeHtml(styleRewardText(lockedId))}</span></div>
          <div class="run-overview-row"><span>禁忌</span><span class="run-overview-muted">${escapeHtml(styleTabooText(lockedId))}</span></div>
          <div class="run-overview-row"><span>偏离风险</span><span class="run-overview-muted">${escapeHtml(styleRiskText(lockedId, this.state.current?.template?.drama))}</span></div>
        </div>`
      : '';

    content.innerHTML = `${styleHud}${goalHtml}${statsHtml}${historyHtml}`;
  },

  render() {
    if (!this.overlay) return;
    this.renderOverview();
    this.renderContract();
    this.renderSettlement();
    this.renderChoice();
    this.renderLog();
  }
};

function toTagText(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return '无';
  return tags.map((t) => String(t)).join(' / ');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function styleName(id) {
  if (id === 'discipline') return '守纪风控流';
  if (id === 'trend') return '趋势跟随流';
  if (id === 'precision') return '低频狙击流';
  if (id === 'volatility') return '波动防御流';
  if (id === 'recovery') return '恢复应急流';
  return id ? String(id) : '未知';
}

function styleRewardText(id) {
  if (id === 'discipline') return '无违规 + 止损先行，buildFit 更高';
  if (id === 'trend') return '顺势执行占比高，buildFit 更高';
  if (id === 'precision') return '2 笔内完成关卡，buildFit 提升';
  if (id === 'volatility') return '波动升高时降杠杆/减仓更稳';
  if (id === 'recovery') return '连亏后收手自救，buildFit 提升';
  return '保持一致性更高分';
}

function styleTabooText(id) {
  if (id === 'discipline') return '不设止损 / 越线违规';
  if (id === 'trend') return '逆势摸顶抄底 / 频繁反手';
  if (id === 'precision') return '超过 2 笔交易（重罚）';
  if (id === 'volatility') return '波动升高还硬上杠杆';
  if (id === 'recovery') return '连亏后 revenge trade';
  return '乱试单';
}

function styleRiskText(id, drama) {
  const d = drama ? String(drama) : '';
  if (d === 'temptation') {
    if (id === 'discipline') return '为了更高分越线';
    if (id === 'trend') return '被诱导逆势抄底';
    if (id === 'precision') return '机会太多导致手痒';
    if (id === 'volatility') return '把波动当机会硬冲';
    if (id === 'recovery') return '亏了想立刻打回来';
  }
  if (d === 'shock') {
    if (id === 'volatility') return '波动事故下杠杆管理是生死线';
    if (id === 'recovery') return '事故后最怕冲动决策';
    if (id === 'precision') return '噪音多时更容易乱试';
    if (id === 'trend') return '假突破会打乱方向';
    if (id === 'discipline') return '规则收紧时别越线';
  }
  if (d === 'finale') return '最后一关最怕“差一点就多做一次”';
  return '保持风格一致';
}

function buildStyleAdviceFromTemplate(template) {
  const t = template && typeof template === 'object' ? template : {};
  const tags = Array.isArray(t.recommendedTags) ? t.recommendedTags.map((x) => String(x)) : [];
  const has = (key) => tags.includes(key);
  const pick = (() => {
    if (has('discipline') || has('risk')) return 'discipline';
    if (has('trend') || has('momentum')) return 'trend';
    if (has('precision') || has('patience')) return 'precision';
    if (has('volatility')) return 'volatility';
    if (has('recovery')) return 'recovery';
    return 'discipline';
  })();
  const title = `今日推荐打法：${styleName(pick)}`;
  const reason = `第 1 关标签偏向 ${tags.slice(0, 3).join(' / ') || '稳健'}`;
  const hint = styleRewardText(pick);
  const risk = styleRiskText(pick, 'temptation');
  return { title, reason, hint, risk };
}

(function injectRunPanelStyle() {
  if (document.getElementById('run-panel-style')) return;
  const style = document.createElement('style');
  style.id = 'run-panel-style';
  style.textContent = '';
  document.head.appendChild(style);
})();
