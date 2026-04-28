window.OnboardingTour = {
  key: 'quant_onboarding_v1_done',
  overlay: null,
  stepIndex: 0,
  steps: [
    {
      title: '欢迎入职',
      body: '这是一款“做交易 + 养成 + 复盘”的游戏。先从工位开始，所有可操作入口都在左侧卡片里。',
      target: '.scene-object-panel'
    },
    {
      title: '交易终端',
      body: '先在“电脑”里下单：开仓、平仓、查看持仓。交易记录会影响你的评分与成长。',
      target: '.scene-object-card[data-object-id="computer"]'
    },
    {
      title: '任务看板',
      body: '“任务看板”是新手主线。按任务一步步做，会给你资金、经验和解锁进度。',
      target: '.scene-object-card[data-object-id="taskBoard"]'
    },
    {
      title: 'Run 挑战',
      body: 'Run 是短局挑战：每关自动结算、三选一构筑，重点训练风控(B2)与执行。',
      target: '#run-btn'
    },
    {
      title: 'AI 助手',
      body: '遇到不会的，随时点 AI 助手：问策略、问行情、问任务怎么做。',
      target: '#ai-btn'
    },
    {
      title: '切换场景',
      body: '右下角的门可以切换场景：去图书馆学基础、去交易大厅感受实盘节奏。',
      target: '.scene-door'
    }
  ],

  start(options = {}) {
    const { force = false } = options;
    if (!force && this.isDone()) return;
    if (this.overlay) return;
    this.stepIndex = 0;
    this._ensureStyle();
    this._mount();
    this._render();
  },

  isDone() {
    try {
      return window.localStorage.getItem(this.key) === '1';
    } catch (_e) {
      return false;
    }
  },

  markDone() {
    try {
      window.localStorage.setItem(this.key, '1');
    } catch (_e) {}
  },

  close({ done = false } = {}) {
    if (!this.overlay) return;
    if (done) this.markDone();
    if (this._boundResize) {
      window.removeEventListener('resize', this._boundResize);
      this._boundResize = null;
    }
    this.overlay.remove();
    this.overlay = null;
  },

  next() {
    this.stepIndex += 1;
    if (this.stepIndex >= this.steps.length) {
      this.close({ done: true });
      return;
    }
    this._render();
  },

  prev() {
    this.stepIndex = Math.max(0, this.stepIndex - 1);
    this._render();
  },

  _mount() {
    const overlay = document.createElement('div');
    overlay.className = 'onboarding-overlay';
    overlay.innerHTML = `
      <div class="onboarding-dim"></div>
      <div class="onboarding-spotlight"></div>
      <div class="onboarding-tooltip">
        <div class="onboarding-kicker">新手向导</div>
        <div class="onboarding-title"></div>
        <div class="onboarding-body"></div>
        <div class="onboarding-footer">
          <button class="onboarding-btn ghost" data-action="skip">跳过</button>
          <div class="onboarding-spacer"></div>
          <button class="onboarding-btn ghost" data-action="prev">上一步</button>
          <button class="onboarding-btn primary" data-action="next">下一步</button>
        </div>
      </div>
    `;

    overlay.querySelector('.onboarding-tooltip').addEventListener('click', (e) => {
      const action = e.target?.getAttribute?.('data-action');
      if (!action) return;
      if (action === 'skip') return this.close({ done: true });
      if (action === 'prev') return this.prev();
      if (action === 'next') return this.next();
    });

    this._boundResize = () => this._render();
    window.addEventListener('resize', this._boundResize, { passive: true });

    document.body.appendChild(overlay);
    this.overlay = overlay;
  },

  _render() {
    if (!this.overlay) return;

    let step = this.steps[this.stepIndex];
    if (!step) return;

    const targetEl = this._findTarget(step.target);
    if (!targetEl) {
      const nextIndex = this._findNextAvailableIndex(this.stepIndex + 1);
      if (nextIndex == null) return this.close({ done: true });
      this.stepIndex = nextIndex;
      step = this.steps[this.stepIndex];
    }

    const target = this._findTarget(step.target);
    const rect = target ? target.getBoundingClientRect() : null;
    const pad = 10;

    const spotlight = this.overlay.querySelector('.onboarding-spotlight');
    const tooltip = this.overlay.querySelector('.onboarding-tooltip');
    const titleEl = this.overlay.querySelector('.onboarding-title');
    const bodyEl = this.overlay.querySelector('.onboarding-body');
    const prevBtn = this.overlay.querySelector('[data-action="prev"]');
    const nextBtn = this.overlay.querySelector('[data-action="next"]');

    titleEl.textContent = step.title;
    bodyEl.textContent = step.body;
    prevBtn.disabled = this.stepIndex === 0;
    nextBtn.textContent = this.stepIndex === this._findLastAvailableIndex() ? '完成' : '下一步';

    if (rect) {
      const x = Math.max(12, rect.left - pad);
      const y = Math.max(12, rect.top - pad);
      const w = Math.min(window.innerWidth - 24, rect.width + pad * 2);
      const h = Math.min(window.innerHeight - 24, rect.height + pad * 2);
      spotlight.style.left = `${x}px`;
      spotlight.style.top = `${y}px`;
      spotlight.style.width = `${w}px`;
      spotlight.style.height = `${h}px`;

      const preferRight = rect.left < window.innerWidth * 0.55;
      const preferBottom = rect.top < window.innerHeight * 0.55;
      const gap = 14;
      const tRect = tooltip.getBoundingClientRect();
      let tx = preferRight ? (x + w + gap) : (x - gap - tRect.width);
      let ty = preferBottom ? (y + h + gap) : (y - gap - tRect.height);
      tx = Math.max(12, Math.min(window.innerWidth - tRect.width - 12, tx));
      ty = Math.max(12, Math.min(window.innerHeight - tRect.height - 12, ty));
      tooltip.style.transform = `translate(${tx}px, ${ty}px)`;
      tooltip.style.opacity = '1';
    } else {
      spotlight.style.left = '50%';
      spotlight.style.top = '50%';
      spotlight.style.width = '1px';
      spotlight.style.height = '1px';
      tooltip.style.transform = `translate(${Math.max(12, window.innerWidth * 0.5 - 190)}px, ${Math.max(12, window.innerHeight * 0.5 - 120)}px)`;
      tooltip.style.opacity = '1';
    }
  },

  _findTarget(selector) {
    if (!selector) return null;
    return document.querySelector(selector);
  },

  _findNextAvailableIndex(start) {
    for (let i = start; i < this.steps.length; i += 1) {
      const el = this._findTarget(this.steps[i].target);
      if (el) return i;
    }
    return null;
  },

  _findLastAvailableIndex() {
    for (let i = this.steps.length - 1; i >= 0; i -= 1) {
      const el = this._findTarget(this.steps[i].target);
      if (el) return i;
    }
    return this.steps.length - 1;
  },

  _ensureStyle() {
    if (document.getElementById('onboarding-style')) return;
    const style = document.createElement('style');
    style.id = 'onboarding-style';
    style.textContent = `
      .onboarding-overlay{position:fixed;inset:0;z-index:16000;font-family:'Noto Sans SC',sans-serif;pointer-events:none}
      .onboarding-dim{position:absolute;inset:0;background:radial-gradient(circle at 40% 30%,rgba(2,6,23,.35),rgba(0,0,0,.55))}
      .onboarding-spotlight{position:absolute;border-radius:16px;box-shadow:0 0 0 9999px rgba(0,0,0,.5),0 0 0 1px rgba(56,189,248,.55),0 12px 35px rgba(0,0,0,.35);pointer-events:none;transition:all .18s ease}
      .onboarding-tooltip{position:absolute;left:0;top:0;transform:translate(12px,12px);width:min(380px,calc(100vw - 24px));border-radius:16px;background:linear-gradient(145deg,rgba(15,23,42,.92),rgba(2,6,23,.92));border:1px solid rgba(148,163,184,.22);box-shadow:0 18px 50px rgba(0,0,0,.42);padding:14px 14px 12px;opacity:0;transition:opacity .12s ease;pointer-events:auto}
      .onboarding-kicker{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:rgba(56,189,248,.9)}
      .onboarding-title{margin-top:6px;font-size:16px;font-weight:800;color:#f8fafc}
      .onboarding-body{margin-top:8px;font-size:13px;line-height:1.55;color:#cbd5e1}
      .onboarding-footer{margin-top:12px;display:flex;align-items:center;gap:8px}
      .onboarding-spacer{flex:1}
      .onboarding-btn{border-radius:12px;padding:8px 10px;font-size:13px;cursor:pointer;border:1px solid rgba(148,163,184,.25);background:rgba(2,6,23,.25);color:#e2e8f0}
      .onboarding-btn:hover{border-color:rgba(56,189,248,.55)}
      .onboarding-btn.primary{background:linear-gradient(135deg,#00d4ff,#0099cc);border-color:transparent;color:#06121f}
      .onboarding-btn.ghost{background:transparent}
      .onboarding-btn:disabled{opacity:.45;cursor:not-allowed}
    `;
    document.head.appendChild(style);
  }
};
