/**
 * 侧边面板组件
 * 从右侧滑入的内容面板
 */
window.SidePanel = {
  currentPanel: null,

  show(options) {
    this.hide();

    const { title = '', content = '' } = options;

    const overlay = document.createElement('div');
    overlay.className = 'side-panel-overlay';
    overlay.id = 'side-panel';

    const panel = document.createElement('div');
    panel.className = 'side-panel';

    panel.innerHTML = `
      <div class="side-panel-header">
        <span class="side-panel-title">${title}</span>
        <button class="side-panel-close" onclick="SidePanel.hide()">✕</button>
      </div>
      <div class="side-panel-content">${content}</div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    // 触发动画
    requestAnimationFrame(() => {
      panel.classList.add('active');
    });

    // 点击遮罩关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.hide();
      }
    });

    this.currentPanel = overlay;
  },

  async showAsync(options) {
    const { title = '', contentLoader } = options;

    this.hide();

    const overlay = document.createElement('div');
    overlay.className = 'side-panel-overlay';
    overlay.id = 'side-panel';

    const panel = document.createElement('div');
    panel.className = 'side-panel';

    panel.innerHTML = `
      <div class="side-panel-header">
        <span class="side-panel-title">${title}</span>
        <button class="side-panel-close" onclick="SidePanel.hide()">✕</button>
      </div>
      <div class="side-panel-content">
        <div class="side-panel-loading">加载中...</div>
      </div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      panel.classList.add('active');
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.hide();
      }
    });

    this.currentPanel = overlay;

    // 异步加载内容
    if (contentLoader) {
      const content = await contentLoader();
      const contentEl = panel.querySelector('.side-panel-content');
      if (contentEl) {
        contentEl.innerHTML = content;
      }
    }
  },

  hide() {
    const overlay = document.getElementById('side-panel');
    if (overlay) {
      const panel = overlay.querySelector('.side-panel');
      if (panel) {
        panel.classList.remove('active');
        setTimeout(() => overlay.remove(), 300);
      } else {
        overlay.remove();
      }
    }
    this.currentPanel = null;
  }
};