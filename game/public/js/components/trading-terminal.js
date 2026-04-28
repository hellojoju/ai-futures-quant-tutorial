window.TradingTerminal = {
  overlay: null,
  container: null,
  state: {
    code: 'RB0',
    direction: 'LONG',
    type: 'MARKET',
    quantity: 1,
    leverage: 10,
    prices: {},
    positions: [],
    activeRun: null
  },

  async show() {
    if (this.overlay) return;

    const overlay = document.createElement('div');
    overlay.className = 'trading-terminal-overlay';
    overlay.innerHTML = `
      <div class="trading-terminal">
        <div class="trading-terminal-header">
          <div class="trading-terminal-title">
            <span class="trading-terminal-badge">Terminal</span>
            <span>交易终端</span>
          </div>
          <div class="trading-terminal-header-actions">
            <button class="trading-terminal-btn is-ghost" data-action="refresh">刷新</button>
            <button class="trading-terminal-btn" data-action="close">关闭</button>
          </div>
        </div>

        <div class="trading-terminal-body">
          <div class="trading-terminal-panel">
            <div class="trading-terminal-panel-title">行情 / 下单</div>

            <div class="trading-terminal-row">
              <label class="trading-terminal-label">合约</label>
              <select class="trading-terminal-select" id="tt-code"></select>
              <div class="trading-terminal-price" id="tt-price">--</div>
            </div>

            <div class="trading-terminal-row">
              <label class="trading-terminal-label">方向</label>
              <div class="trading-terminal-seg" id="tt-direction">
                <button class="trading-terminal-seg-btn is-active" data-value="LONG">做多</button>
                <button class="trading-terminal-seg-btn" data-value="SHORT">做空</button>
              </div>
            </div>

            <div class="trading-terminal-row">
              <label class="trading-terminal-label">类型</label>
              <div class="trading-terminal-seg" id="tt-type">
                <button class="trading-terminal-seg-btn is-active" data-value="MARKET">市价单</button>
                <button class="trading-terminal-seg-btn" data-value="LIMIT">限价单</button>
                <button class="trading-terminal-seg-btn" data-value="STOP">条件单</button>
              </div>
            </div>

            <div class="trading-terminal-grid" id="tt-price-grid" style="display:none; margin-bottom: 12px;">
              <div class="trading-terminal-field" style="grid-column: span 2;">
                <label class="trading-terminal-label">触发价格</label>
                <input class="trading-terminal-input" id="tt-order-price" type="number" min="0" step="0.1" placeholder="输入价格" />
              </div>
            </div>

            <div class="trading-terminal-grid">
              <div class="trading-terminal-field">
                <label class="trading-terminal-label">手数</label>
                <input class="trading-terminal-input" id="tt-qty" type="number" min="1" step="1" value="1" />
              </div>
              <div class="trading-terminal-field">
                <label class="trading-terminal-label">杠杆</label>
                <input class="trading-terminal-input" id="tt-lev" type="number" min="1" step="1" value="10" />
              </div>
            </div>

            <div class="trading-terminal-grid" style="margin-top: 10px;">
              <div class="trading-terminal-field">
                <label class="trading-terminal-label">止损价</label>
                <input class="trading-terminal-input" id="tt-sl" type="number" min="0" step="0.1" placeholder="可选" />
              </div>
              <div class="trading-terminal-field">
                <label class="trading-terminal-label">止盈价</label>
                <input class="trading-terminal-input" id="tt-tp" type="number" min="0" step="0.1" placeholder="可选" />
              </div>
            </div>

            <div class="trading-terminal-actions">
              <button class="trading-terminal-action is-long" id="tt-btn-open" data-action="open">买入开仓</button>
              <button class="trading-terminal-action is-short" id="tt-btn-close" data-action="close">卖出平仓</button>
            </div>

            <div class="trading-terminal-tactics" id="tt-tactics" style="display:none;"></div>

            <div class="trading-terminal-hint" id="tt-hint"></div>
          </div>

          <div class="trading-terminal-panel">
            <div class="trading-terminal-panel-title">当前挂单</div>
            <div class="trading-terminal-positions" id="tt-orders"></div>
          </div>

          <div class="trading-terminal-panel">
            <div class="trading-terminal-panel-title">当前持仓</div>
            <div class="trading-terminal-positions" id="tt-positions"></div>
          </div>
        </div>
      </div>
    `;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.hide();
    });

    overlay.querySelector('[data-action="close"]').addEventListener('click', () => this.hide());
    overlay.querySelector('[data-action="refresh"]').addEventListener('click', () => this.refresh());
    overlay.querySelector('.trading-terminal-actions [data-action="open"]').addEventListener('click', () => this.placeOrder('OPEN'));
    overlay.querySelector('.trading-terminal-actions [data-action="close"]').addEventListener('click', () => this.placeOrder('CLOSE'));

    const directionEl = overlay.querySelector('#tt-direction');
    directionEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-value]');
      if (!btn) return;
      directionEl.querySelectorAll('.trading-terminal-seg-btn').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.state.direction = btn.dataset.value;
      this.updateActionButtons();
    });

    const typeEl = overlay.querySelector('#tt-type');
    typeEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-value]');
      if (!btn) return;
      typeEl.querySelectorAll('.trading-terminal-seg-btn').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.state.type = btn.dataset.value;
      const priceGrid = overlay.querySelector('#tt-price-grid');
      if (this.state.type === 'MARKET') {
        priceGrid.style.display = 'none';
      } else {
        priceGrid.style.display = 'grid';
      }
      this.updateActionButtons();
    });

    overlay.querySelector('#tt-qty').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.state.quantity = Number.isFinite(v) && v > 0 ? Math.floor(v) : 1;
    });
    overlay.querySelector('#tt-lev').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.state.leverage = Number.isFinite(v) && v > 0 ? Math.floor(v) : 10;
    });

    overlay.querySelector('#tt-code').addEventListener('change', (e) => {
      this.state.code = e.target.value;
      this.refreshPrice();
      this.refreshPositions();
    });

    this.overlay = overlay;
    this.container = overlay.querySelector('.trading-terminal');
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));

    await this.refresh();
  },

  hide() {
    if (!this.overlay) return;
    const overlay = this.overlay;
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 200);
    this.overlay = null;
    this.container = null;
  },

  updateActionButtons() {
    if (!this.overlay) return;
    const btnOpen = this.overlay.querySelector('#tt-btn-open');
    const btnClose = this.overlay.querySelector('#tt-btn-close');
    const typeLabel = this.state.type === 'MARKET' ? '市价' : (this.state.type === 'LIMIT' ? '限价' : '条件');
    
    if (this.state.direction === 'LONG') {
      btnOpen.textContent = `${typeLabel}买入开多`;
      btnClose.textContent = `${typeLabel}卖出平多`;
    } else {
      btnOpen.textContent = `${typeLabel}卖出开空`;
      btnClose.textContent = `${typeLabel}买入平空`;
    }
  },

  async refresh() {
    await Promise.all([this.refreshPrices(), this.refreshPositions(), this.refreshOrders(), this.refreshActiveRun()]);
    this.refreshPrice();
    this.renderTactics();
  },

  async refreshPrices() {
    try {
      const res = await fetch('/api/trading/prices', { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        this.state.prices = data.data || {};
        this.renderCodeOptions();
      }
    } catch (e) {}
  },

  async refreshPositions() {
    if (!this.overlay) return;
    try {
      const res = await fetch('/api/trading/positions', { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        this.state.positions = Array.isArray(data.data) ? data.data : [];
        this.renderPositions();
      }
    } catch (e) {}
  },

  refreshPrice() {
    if (!this.overlay) return;
    const priceEl = this.overlay.querySelector('#tt-price');
    const p = this.state.prices?.[this.state.code];
    priceEl.textContent = Number.isFinite(p) ? p.toFixed(2) : '--';
  },

  renderCodeOptions() {
    if (!this.overlay) return;
    const select = this.overlay.querySelector('#tt-code');
    const codes = Object.keys(this.state.prices || {});
    const list = codes.length > 0 ? codes : ['RB0', 'HC0', 'I0', 'J0', 'JM0', 'CU0', 'AL0', 'ZN0', 'AU0', 'AG0'];

    select.innerHTML = list.map(c => `<option value="${c}">${c}</option>`).join('');
    if (!list.includes(this.state.code)) {
      this.state.code = list[0];
    }
    select.value = this.state.code;
  },

  async refreshOrders() {
    if (!this.overlay) return;
    try {
      const res = await fetch('/api/trading/orders/pending', { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        this.state.orders = Array.isArray(data.data) ? data.data : [];
        this.renderOrders();
      }
    } catch (e) {}
  },

  async refreshActiveRun() {
    try {
      const res = await fetch('/api/run/active', { credentials: 'include' });
      const data = await res.json();
      if (data?.success) {
        this.state.activeRun = data.data;
      }
    } catch (e) {
      this.state.activeRun = null;
    }
  },

  renderTactics() {
    if (!this.overlay) return;
    const wrap = this.overlay.querySelector('#tt-tactics');
    if (!wrap) return;

    const active = this.state.activeRun;
    const hintEl = this.overlay.querySelector('#tt-hint');
    const openBtn = this.overlay.querySelector('#tt-btn-open');
    const cooldownUntil = active?.breathCooldownUntil ? new Date(String(active.breathCooldownUntil)) : null;
    const now = new Date();
    const inCooldown = cooldownUntil && Number.isFinite(cooldownUntil.getTime()) && now.getTime() < cooldownUntil.getTime();
    if (openBtn) openBtn.disabled = Boolean(inCooldown);
    if (inCooldown && hintEl) {
      hintEl.textContent = `冷静期：禁止开仓至 ${cooldownUntil.toLocaleTimeString()}`;
    }

    const tactics = Array.isArray(active?.tactics) ? active.tactics : [];
    const runId = active?.runId;
    const attemptId = active?.attemptId;

    if (!runId || !attemptId || tactics.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }

    const supported = tactics
      .map((t) => String(t.cardId))
      .filter((id) => id === 'tac_reduce_half' || id === 'tac_flatten_all');
    if (supported.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }

    const buttons = supported.map((id) => {
      const label = id === 'tac_flatten_all' ? '一键清仓' : '减半仓';
      return `<button class="trading-terminal-btn is-ghost" data-tactic-id="${id}">${label}</button>`;
    }).join('');

    wrap.style.display = 'flex';
    wrap.innerHTML = `
      <div class="trading-terminal-tactics-title">战术</div>
      <div class="trading-terminal-tactics-actions">${buttons}</div>
    `;

    wrap.querySelectorAll('[data-tactic-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tacticId = btn.getAttribute('data-tactic-id');
        if (hintEl) hintEl.textContent = '执行战术中...';
        try {
          const res = await fetch(`/api/run/${runId}/tactic/execute`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tacticId, requestId: `tt-${Date.now()}-${Math.random().toString(16).slice(2)}` })
          });
          const data = await res.json();
          if (!data?.success) {
            if (hintEl) hintEl.textContent = data?.error || '执行失败';
            return;
          }
          if (hintEl) hintEl.textContent = '战术已执行';
          await window.GameState.reload();
          await this.refreshPositions();
          await this.refreshOrders();
        } catch (e) {
          if (hintEl) hintEl.textContent = '网络错误';
        }
      });
    });
  },

  renderOrders() {
    if (!this.overlay) return;
    const listEl = this.overlay.querySelector('#tt-orders');
    const rows = this.state.orders || [];
    if (rows.length === 0) {
      listEl.innerHTML = `<div class="trading-terminal-empty">暂无挂单</div>`;
      return;
    }

    listEl.innerHTML = rows.map((o) => {
      const dirText = o.direction === 'LONG' ? '多' : '空';
      const actionText = o.action === 'OPEN' ? '开' : '平';
      const typeText = o.type === 'LIMIT' ? '限价' : '条件';
      const priceText = Number.isFinite(o.price) ? o.price.toFixed(2) : '--';
      return `
        <div class="trading-terminal-pos">
          <div class="trading-terminal-pos-main">
            <div class="trading-terminal-pos-code">${o.code}</div>
            <div class="trading-terminal-pos-meta">
              <span class="trading-terminal-pos-dir">${typeText}${actionText}${dirText}</span>
              <span class="trading-terminal-pos-qty">${o.quantity} 手</span>
              <span class="trading-terminal-pos-price">触发价 ${priceText}</span>
            </div>
          </div>
          <div class="trading-terminal-pos-side">
            <button class="trading-terminal-btn is-ghost" data-cancel-order="${o.id}">撤单</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-cancel-order]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.cancelOrder;
        try {
          const res = await fetch(`/api/trading/orders/${id}`, { method: 'DELETE', credentials: 'include' });
          if (res.ok) {
            await this.refreshOrders();
            await window.GameState.reload();
          }
        } catch (e) {}
      });
    });
  },

  renderPositions() {
    if (!this.overlay) return;
    const listEl = this.overlay.querySelector('#tt-positions');
    const rows = this.state.positions || [];
    if (rows.length === 0) {
      listEl.innerHTML = `<div class="trading-terminal-empty">暂无持仓</div>`;
      return;
    }

    listEl.innerHTML = rows.map((p) => {
      const pnl = Number(p.unrealizedPnl || 0);
      const pnlClass = pnl > 0 ? 'is-profit' : pnl < 0 ? 'is-loss' : '';
      const dirText = p.direction === 'LONG' ? '多' : '空';
      const last = Number.isFinite(p.lastPrice) ? p.lastPrice.toFixed(2) : '--';
      const avg = Number.isFinite(p.avgPrice) ? p.avgPrice.toFixed(2) : '--';
      const pnlText = Number.isFinite(pnl) ? pnl.toFixed(2) : '--';
      return `
        <div class="trading-terminal-pos">
          <div class="trading-terminal-pos-main">
            <div class="trading-terminal-pos-code">${p.code}</div>
            <div class="trading-terminal-pos-meta">
              <span class="trading-terminal-pos-dir">${dirText}</span>
              <span class="trading-terminal-pos-qty">${p.quantity} 手</span>
              <span class="trading-terminal-pos-price">均价 ${avg}</span>
              <span class="trading-terminal-pos-price">现价 ${last}</span>
            </div>
          </div>
          <div class="trading-terminal-pos-side">
            <div class="trading-terminal-pos-pnl ${pnlClass}">${pnlText}</div>
            <button class="trading-terminal-btn is-ghost" data-close-pos="${p.id}">平仓</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-close-pos]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.closePos;
        const pos = (this.state.positions || []).find(p => p.id === id);
        if (!pos) return;
        this.state.code = pos.code;
        this.state.direction = pos.direction;
        this.state.quantity = pos.quantity;
        const qtyInput = this.overlay.querySelector('#tt-qty');
        qtyInput.value = String(pos.quantity);
        this.overlay.querySelectorAll('#tt-direction .trading-terminal-seg-btn').forEach(b => {
          b.classList.toggle('is-active', b.dataset.value === pos.direction);
        });
        await this.placeOrder('CLOSE');
      });
    });
  },

  async placeOrder(action) {
    if (!this.overlay) return;
    const hintEl = this.overlay.querySelector('#tt-hint');
    hintEl.textContent = '提交中...';
    hintEl.className = 'trading-terminal-hint';

    const orderPriceInput = this.overlay.querySelector('#tt-order-price');
    const price = this.state.type !== 'MARKET' ? Number(orderPriceInput.value) : null;
    const stopLossInput = this.overlay.querySelector('#tt-sl');
    const takeProfitInput = this.overlay.querySelector('#tt-tp');
    const stopLossPrice = action === 'OPEN' ? Number(stopLossInput?.value) : null;
    const takeProfitPrice = action === 'OPEN' ? Number(takeProfitInput?.value) : null;

    const payload = {
      code: this.state.code,
      direction: this.state.direction,
      action,
      type: this.state.type,
      price,
      quantity: this.state.quantity
    };
    if (action === 'OPEN') payload.leverage = this.state.leverage;
    if (action === 'OPEN' && Number.isFinite(stopLossPrice) && stopLossPrice > 0) payload.stopLossPrice = stopLossPrice;
    if (action === 'OPEN' && Number.isFinite(takeProfitPrice) && takeProfitPrice > 0) payload.takeProfitPrice = takeProfitPrice;

    try {
      const res = await fetch('/api/trading/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) {
        hintEl.textContent = data.error || '下单失败';
        return;
      }
      
      if (this.state.type === 'MARKET') {
        hintEl.textContent = `成交价 ${Number(data.data.executePrice).toFixed(2)}，余额 ${Number(data.data.balance).toFixed(2)}`;
      } else {
        hintEl.textContent = `挂单成功，触发价 ${price.toFixed(2)}`;
      }
      
      await window.GameState.reload();
      await this.refreshPositions();
      await this.refreshOrders();
      await this.refreshPrices();
      this.refreshPrice();
    } catch (e) {
      hintEl.textContent = '网络错误';
    }
  }
};
