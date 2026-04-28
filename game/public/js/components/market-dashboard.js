window.MarketDashboard = {
  overlay: null,
  source: null,
  lastClose: {},
  selectedCode: null,
  selectedPeriod: '1m',
  chart: null,
  candleSeries: null,
  volumeSeries: null,
  lastCandle: null,

  show(options = {}) {
    const codes = Array.isArray(options.codes) && options.codes.length > 0
      ? options.codes
      : ['RB0', 'I0', 'AU0', 'CU0', 'AG0'];

    this.hide();
    this.selectedCode = codes[0] || null;
    this.selectedPeriod = options.period || '1m';

    const overlay = document.createElement('div');
    overlay.className = 'side-panel-overlay';
    overlay.id = 'market-dashboard';

    const panel = document.createElement('div');
    panel.className = 'side-panel';
    panel.style.width = '920px';

    panel.innerHTML = `
      <div class="side-panel-header">
        <span class="side-panel-title">📡 实时行情看板</span>
        <button class="side-panel-close">✕</button>
      </div>
      <div class="side-panel-content">
        <div style="display:flex; gap: 12px; align-items: stretch; height: 540px;">
          <div style="width: 260px; flex-shrink: 0; border-right: 1px solid #333; padding-right: 12px; overflow: auto;">
            <div style="display:flex; gap: 8px; align-items:center; margin-bottom: 12px;">
              <div style="font-size: 12px; color: #888;">订阅:</div>
              <div style="font-size: 12px; color: #ccc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${codes.join(', ')}</div>
            </div>
            <div id="market-dashboard-list" style="display:flex; flex-direction: column; gap: 8px;"></div>
          </div>
          <div style="flex: 1; min-width: 0; display:flex; flex-direction: column;">
            <div id="md-toolbar" style="display:flex; gap: 8px; align-items:center; margin-bottom: 10px;">
              <button class="dialog-btn" data-period="1m">1m</button>
              <button class="dialog-btn" data-period="5m">5m</button>
              <button class="dialog-btn" data-period="15m">15m</button>
              <button class="dialog-btn" data-period="1h">1h</button>
              <button class="dialog-btn" data-period="1d">1d</button>
              <div style="margin-left:auto; color:#888; font-size: 12px;" id="md-selected-label"></div>
            </div>
            <div id="md-chart" style="flex: 1; min-height: 0; border: 1px solid #333; border-radius: 8px; overflow: hidden; background: rgba(0,0,0,0.35);"></div>
          </div>
        </div>
      </div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      panel.classList.add('active');
    });

    const closeBtn = panel.querySelector('.side-panel-close');
    if (closeBtn) closeBtn.addEventListener('click', () => this.hide());

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.hide();
    });

    this.overlay = overlay;
    this.renderSkeleton(codes);
    this.bindToolbar();
    this.updateSelectedLabel();
    this.initChart();
    if (this.selectedCode) {
      this.loadChartData(this.selectedCode, this.selectedPeriod).catch(() => {});
    }
    this.connect(codes);
  },

  hide() {
    if (this.source) {
      this.source.close();
      this.source = null;
    }
    this.destroyChart();
    const overlay = document.getElementById('market-dashboard');
    if (overlay) {
      const panel = overlay.querySelector('.side-panel');
      if (panel) {
        panel.classList.remove('active');
        setTimeout(() => overlay.remove(), 300);
      } else {
        overlay.remove();
      }
    }
    this.overlay = null;
  },

  renderSkeleton(codes) {
    const list = document.getElementById('market-dashboard-list');
    if (!list) return;
    list.innerHTML = codes.map(code => `
      <div class="news-item" id="md-row-${code}" data-code="${code}" style="display:flex; justify-content: space-between; align-items: center; cursor: pointer; transition: background 0.2s;">
        <div style="display:flex; gap: 8px; align-items: center;">
          <span class="news-code">${code}</span>
          <span class="news-name" id="md-name-${code}" style="color:#aaa;">-</span>
        </div>
        <div style="display:flex; gap: 10px; align-items: baseline;">
          <span id="md-price-${code}" style="color:#fff; font-weight:700;">-</span>
          <span id="md-chg-${code}" style="font-size: 12px; color:#888;">-</span>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-code]').forEach((row) => {
      row.addEventListener('click', () => {
        const code = row.getAttribute('data-code');
        if (!code) return;
        this.selectCode(code);
      });
    });
    this.highlightSelectedCode();
  },

  connect(codes) {
    const url = `/api/market/stream?codes=${encodeURIComponent(codes.join(','))}`;
    const source = new EventSource(url);
    this.source = source;

    source.addEventListener('snapshot', (evt) => {
      try {
        const list = JSON.parse(evt.data || '[]');
        list.forEach(q => this.applyQuote(q));
      } catch (_) {}
    });

    source.addEventListener('quote', (evt) => {
      try {
        const q = JSON.parse(evt.data || '{}');
        this.applyQuote(q);
      } catch (_) {}
    });

    source.addEventListener('error', () => {});
  },

  applyQuote(q) {
    if (!q || !q.code) return;
    const code = q.code;
    const priceEl = document.getElementById(`md-price-${code}`);
    const nameEl = document.getElementById(`md-name-${code}`);
    const chgEl = document.getElementById(`md-chg-${code}`);
    const rowEl = document.getElementById(`md-row-${code}`);
    if (!priceEl || !chgEl || !rowEl) return;

    if (nameEl && q.name) nameEl.textContent = q.name;

    const prev = this.lastClose[code];
    const next = Number(q.close);
    if (!Number.isFinite(next)) return;

    priceEl.textContent = next.toFixed(2);

    if (Number.isFinite(prev)) {
      const diff = next - prev;
      const pct = prev === 0 ? 0 : (diff / prev) * 100;
      const sign = diff >= 0 ? '+' : '';
      chgEl.textContent = `${sign}${diff.toFixed(2)} (${sign}${pct.toFixed(2)}%)`;
      chgEl.style.color = diff >= 0 ? '#4ade80' : '#ef4444';
      this.flash(rowEl, diff >= 0 ? 'up' : 'down');
    } else {
      chgEl.textContent = '-';
      chgEl.style.color = '#888';
    }

    this.lastClose[code] = next;

    if (this.selectedCode === code) {
      this.updateChartFromQuote(q);
    }
  },

  flash(el, dir) {
    if (!el) return;
    const color = dir === 'up' ? 'rgba(74, 222, 128, 0.18)' : 'rgba(239, 68, 68, 0.18)';
    const prevBg = el.style.background;
    el.style.background = color;
    setTimeout(() => {
      el.style.background = prevBg;
    }, 300);
  },

  bindToolbar() {
    const toolbar = document.getElementById('md-toolbar');
    if (!toolbar) return;
    toolbar.querySelectorAll('[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const period = btn.getAttribute('data-period');
        if (!period) return;
        this.selectPeriod(period);
      });
    });
    this.highlightSelectedPeriod();
  },

  updateSelectedLabel() {
    const el = document.getElementById('md-selected-label');
    if (!el) return;
    el.textContent = this.selectedCode ? `${this.selectedCode} · ${this.selectedPeriod}` : '';
  },

  highlightSelectedPeriod() {
    const toolbar = document.getElementById('md-toolbar');
    if (!toolbar) return;
    toolbar.querySelectorAll('[data-period]').forEach((btn) => {
      const period = btn.getAttribute('data-period');
      btn.classList.toggle('primary', period === this.selectedPeriod);
    });
  },

  highlightSelectedCode() {
    const list = document.getElementById('market-dashboard-list');
    if (!list) return;
    list.querySelectorAll('[data-code]').forEach((row) => {
      const code = row.getAttribute('data-code');
      row.style.background = (code === this.selectedCode) ? 'rgba(24, 144, 255, 0.12)' : '';
      row.style.border = (code === this.selectedCode) ? '1px solid rgba(24, 144, 255, 0.35)' : '1px solid rgba(255,255,255,0)';
      row.style.borderRadius = '8px';
      row.style.padding = '10px';
    });
  },

  selectCode(code) {
    if (code === this.selectedCode) return;
    this.selectedCode = code;
    this.updateSelectedLabel();
    this.highlightSelectedCode();
    this.initChart();
    this.loadChartData(code, this.selectedPeriod).catch(() => {});
  },

  selectPeriod(period) {
    if (period === this.selectedPeriod) return;
    this.selectedPeriod = period;
    this.updateSelectedLabel();
    this.highlightSelectedPeriod();
    if (this.selectedCode) {
      this.initChart();
      this.loadChartData(this.selectedCode, this.selectedPeriod).catch(() => {});
    }
  },

  initChart() {
    if (!window.LightweightCharts) return;
    const container = document.getElementById('md-chart');
    if (!container) return;
    this.destroyChart();

    const chart = window.LightweightCharts.createChart(container, {
      layout: {
        textColor: '#d1d4dc',
        background: { type: 'solid', color: '#0b0f17' }
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.06)' },
        horzLines: { color: 'rgba(255,255,255,0.06)' }
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false
      },
      rightPriceScale: {
        borderColor: 'rgba(255,255,255,0.12)'
      },
      crosshair: {
        mode: 1
      }
    });

    const candleSeries = chart.addSeries(window.LightweightCharts.CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350'
    });

    const volumeSeries = chart.addSeries(window.LightweightCharts.HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: ''
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 }
    });

    this.chart = chart;
    this.candleSeries = candleSeries;
    this.volumeSeries = volumeSeries;
    this.lastCandle = null;

    requestAnimationFrame(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) chart.resize(w, h);
    });
  },

  destroyChart() {
    if (this.chart) {
      this.chart.remove();
    }
    this.chart = null;
    this.candleSeries = null;
    this.volumeSeries = null;
    this.lastCandle = null;
  },

  async loadChartData(code, period) {
    const container = document.getElementById('md-chart');
    if (!container) return;

    if (!window.LightweightCharts) {
      container.innerHTML = '<div style="padding: 18px; color:#aaa;">图表库未加载（Lightweight Charts）</div>';
      return;
    }

    const res = await fetch(`/api/market/klines/${encodeURIComponent(code)}?period=${encodeURIComponent(period)}&limit=200`, { credentials: 'include' });
    const json = await res.json();
    if (!json || !json.success || !json.data || !Array.isArray(json.data.klines)) {
      return;
    }

    const klines = json.data.klines;
    const candles = klines.map((k) => ({
      time: Math.floor(new Date(k.timestamp).getTime() / 1000),
      open: Number(k.open),
      high: Number(k.high),
      low: Number(k.low),
      close: Number(k.close)
    }));

    const volumes = klines.map((k) => {
      const open = Number(k.open);
      const close = Number(k.close);
      return {
        time: Math.floor(new Date(k.timestamp).getTime() / 1000),
        value: Number(k.volume) || 0,
        color: close >= open ? 'rgba(38, 166, 154, 0.45)' : 'rgba(239, 83, 80, 0.45)'
      };
    });

    if (!this.candleSeries || !this.volumeSeries) return;

    this.candleSeries.setData(candles);
    this.volumeSeries.setData(volumes);
    this.lastCandle = candles[candles.length - 1] || null;
  },

  bucketSeconds(dateLike, period) {
    const d = new Date(dateLike);
    const y = d.getFullYear();
    const mo = d.getMonth();
    const da = d.getDate();
    const h = d.getHours();
    const mi = d.getMinutes();

    if (period === '5m') {
      return Math.floor(new Date(y, mo, da, h, Math.floor(mi / 5) * 5, 0, 0).getTime() / 1000);
    }
    if (period === '15m') {
      return Math.floor(new Date(y, mo, da, h, Math.floor(mi / 15) * 15, 0, 0).getTime() / 1000);
    }
    if (period === '1h') {
      return Math.floor(new Date(y, mo, da, h, 0, 0, 0).getTime() / 1000);
    }
    if (period === '1d') {
      return Math.floor(new Date(y, mo, da, 0, 0, 0, 0).getTime() / 1000);
    }
    return Math.floor(new Date(y, mo, da, h, mi, 0, 0).getTime() / 1000);
  },

  updateChartFromQuote(q) {
    if (!this.candleSeries || !this.volumeSeries) return;
    if (!q || !q.timestamp) return;
    const time = this.bucketSeconds(q.timestamp, this.selectedPeriod);
    const close = Number(q.close);
    const high = Number(q.high);
    const low = Number(q.low);
    const open = Number(q.open);
    if (!Number.isFinite(close)) return;

    let candle = this.lastCandle;

    if (!candle || candle.time !== time) {
      candle = {
        time,
        open: Number.isFinite(open) ? open : close,
        high: Number.isFinite(high) ? high : close,
        low: Number.isFinite(low) ? low : close,
        close
      };
    } else {
      candle = {
        time,
        open: candle.open,
        high: Number.isFinite(high) ? Math.max(candle.high, high) : Math.max(candle.high, close),
        low: Number.isFinite(low) ? Math.min(candle.low, low) : Math.min(candle.low, close),
        close
      };
    }

    this.candleSeries.update(candle);
    this.lastCandle = candle;

    const vol = Number(q.volume) || 0;
    this.volumeSeries.update({
      time,
      value: vol,
      color: candle.close >= candle.open ? 'rgba(38, 166, 154, 0.45)' : 'rgba(239, 83, 80, 0.45)'
    });
  }
};
