/**
 * 游戏主模块
 */

window.Game = {
  initialized: false,
  container: null,

  /**
   * 初始化游戏
   */
  async init() {
    if (this.initialized) return;

    this.container = document.getElementById('app');
    if (!this.container) {
      console.error('找不到 #app 容器');
      return;
    }

    // 显示加载状态
    this.container.innerHTML = `
      <div class="game-container" style="text-align: center; padding: 100px 20px;">
        <div style="font-size: 48px; margin-bottom: 20px;">🎮</div>
        <div style="color: var(--text-muted);">正在初始化游戏...</div>
      </div>
    `;

    try {
      // 初始化状态（从 API 加载用户数据）
      const isNew = await window.GameState.init();

      // 订阅状态变化，自动更新 UI
      window.GameState.subscribe((event, eventData, state) => {
        // 状态重新加载或更新时刷新头部
        if (event === 'reload' || event.startsWith('update:')) {
          this.refreshHeader();
        }
      });

      // 渲染主界面
      this.renderMain();

      // 新用户欢迎流程
      if (isNew) {
        await this.showWelcome();
        if (window.OnboardingTour) {
          const shouldSkipOnboarding = (() => {
            try {
              const params = new URLSearchParams(window.location.search || '');
              if (params.get('skipOnboarding') === '1') return true;
              if (window.localStorage.getItem('quant_e2e_skip_onboarding') === '1') return true;
            } catch (_e) {}
            return Boolean(window.__E2E__ || window.__E2E_SKIP_ONBOARDING__);
          })();
          if (!shouldSkipOnboarding) {
            setTimeout(() => window.OnboardingTour.start({ force: false }), 250);
          }
        }
      }

      this.initialized = true;
      console.log('游戏初始化完成');
    } catch (e) {
      console.error('游戏初始化失败:', e);
      this.container.innerHTML = `
        <div class="game-container" style="text-align: center; padding: 100px 20px;">
          <div style="font-size: 48px; margin-bottom: 20px;">❌</div>
          <div style="color: var(--accent-danger);">初始化失败</div>
          <div style="color: var(--text-muted); margin-top: 10px;">请确保后端服务已启动: npm run dev</div>
        </div>
      `;
    }
  },

  /**
   * 渲染主界面
   */
  renderMain() {
    this.container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'game-container';
    wrapper.id = 'game-wrapper';

    window.GameUI.renderHeader(wrapper);

    const content = document.createElement('div');
    content.id = 'main-content';
    wrapper.appendChild(content);

    this.container.appendChild(wrapper);

    // 初始化场景管理器
    window.SceneManager.init(content);

    // 初始化各个 Board
    if (window.IntelBoard) {
      window.IntelBoardInstance = new window.IntelBoard();
      window.IntelBoardInstance.init(wrapper);
    }

    // 默认进入工位场景
    window.SceneManager.switchTo('desk');
  },

  /**
   * 刷新头部UI（状态变化时调用）
   */
  refreshHeader() {
    const wrapper = document.getElementById('game-wrapper');
    if (!wrapper) return;

    const oldHeader = wrapper.querySelector('.game-header');
    if (oldHeader) {
      oldHeader.remove();
    }

    window.GameUI.renderHeader(wrapper);
  },

  /**
   * 渲染内容区域
   */
  renderContent() {
    // 场景化后，由 SceneManager 管理内容渲染
    // 此方法保留以兼容旧代码
  },

  /**
   * 新用户欢迎流程
   */
  async showWelcome() {
    const result = await window.GameUI.showDialog({
      avatar: '👨',
      content: '哟，新来的？欢迎加入自营交易团队。\n\n我是老王，在这儿混了十年了。期货这东西，亏钱容易赚钱难。\n\n但你既然来了，我就教你几招。\n\n准备好了没？',
      buttons: [
        { text: '开始', value: 'start', primary: true },
        { text: '先了解一下', value: 'intro' }
      ]
    });

    if (result === 'start') {
      window.GameUI.showReward({
        title: '学徒入职',
        items: [
          { icon: '💰', text: '虚拟资金 +10,000' },
          { icon: '⭐', text: '经验值 +10' },
          { icon: '🏆', text: '称号：新人学徒' }
        ]
      });

      // 添加初始称号
      const state = window.GameState.get();
      const titles = state.achievements?.titles || [];
      if (!titles.includes('新人学徒')) {
        await window.GameState.set('achievements.titles', [...titles, '新人学徒']);
      }
    }
  }
};

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  window.Game.init();
});
