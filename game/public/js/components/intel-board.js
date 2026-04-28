/**
 * 情报终端组件 (Intel Board)
 * 允许玩家花费资金购买暗网情报 (T0级别新闻)
 */
class IntelBoard {
  constructor() {
    this.container = null;
    this.isVisible = false;
    this.intelData = [];
  }

  init(parent) {
    this.container = document.createElement('div');
    this.container.className = 'intel-board';
    this.container.style.display = 'none';

    parent.appendChild(this.container);
    this.loadIntel();
  }

  async loadIntel() {
    try {
      const response = await fetch('/api/market/intel', { credentials: 'include' });
      const data = await response.json();
      if (data.success) {
        this.intelData = data.data;
        this.render();
      }
    } catch (error) {
      console.error('加载情报失败:', error);
    }
  }

  show() {
    if (!this.container) return;
    this.loadIntel(); // 每次打开刷新
    this.container.style.display = 'block';
    this.container.classList.add('active');
    this.isVisible = true;
  }

  hide() {
    if (!this.container) return;
    this.container.classList.remove('active');
    this.container.style.display = 'none';
    this.isVisible = false;
  }

  toggle() {
    if (this.isVisible) this.hide();
    else this.show();
  }

  render() {
    if (!this.container) return;

    let html = `
      <div class="intel-board-backdrop"></div>
      <div class="intel-board-shell">
        <div class="intel-board-header">
          <div>
            <div class="intel-board-title">暗网情报终端</div>
            <div class="intel-board-subtitle">T0 级线索 · 比公开消息更早一步</div>
          </div>
          <button class="intel-board-close close-btn" type="button">✕</button>
        </div>
    `;

    if (!this.intelData || this.intelData.length === 0) {
      html += `<div class="intel-empty">当前没有可用的内部情报。</div>`;
    } else {
      html += '<div class="intel-board-grid">';
      this.intelData.forEach(intel => {
        const timeStr = new Date(intel.releaseAt).toLocaleTimeString();
        html += `
          <div class="intel-card ${intel.isBought ? 'is-bought' : ''}">
            <div class="intel-card-head">
              <span class="intel-card-title">${intel.title}</span>
              <span class="intel-card-time">公开时间 ${timeStr}</span>
            </div>
            <div class="intel-card-body">${intel.content}</div>
            <div class="intel-card-foot">
              ${!intel.isBought ? `
                <span class="intel-chip">T0 线索</span>
                <button class="intel-buy-btn buy-btn" data-id="${intel.id}" type="button">支付 ¥${intel.price} 解密</button>
              ` : `
                <span class="intel-chip">✅ 已解密</span>
              `}
            </div>
          </div>
        `;
      });
      html += '</div>';
    }

    html += '</div>';

    this.container.innerHTML = html;
    this.bindEvents();
  }

  bindEvents() {
    const closeBtn = this.container.querySelector('.close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.hide());
    }

    const backdrop = this.container.querySelector('.intel-board-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => this.hide());
    }

    const buyBtns = this.container.querySelectorAll('.buy-btn');
    buyBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.target.dataset.id;
        try {
          const res = await fetch('/api/market/intel/buy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ newsId: id })
          });
          const data = await res.json();
          if (data.success) {
            window.GameUI?.showToast('解密成功！');
            await window.GameState?.reload();
            this.loadIntel();
          } else {
            window.GameUI?.showToast('解密失败: ' + data.error);
          }
        } catch (err) {
          window.GameUI?.showToast('网络错误');
        }
      });
    });
  }
}

window.IntelBoard = IntelBoard;
