/**
 * 认证模块
 */

window.GameAuth = {
  isRegisterMode: false,

  init() {
    this.checkAuth();

    const form = document.getElementById('loginForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submit();
      });
    }

    const switchLink = document.getElementById('switchLink');
    if (switchLink) {
      switchLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleMode();
      });
    }
  },

  async checkAuth() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      const data = await res.json();

      if (data.success) {
        window.location.href = '/game.html';
      }
    } catch (e) {
      // 未登录，显示登录页面
    }
  },

  toggleMode() {
    this.isRegisterMode = !this.isRegisterMode;

    const nicknameGroup = document.getElementById('nicknameGroup');
    const submitBtn = document.getElementById('submitBtn');
    const switchText = document.getElementById('switchText');
    const switchLink = document.getElementById('switchLink');

    if (this.isRegisterMode) {
      nicknameGroup.style.display = 'block';
      submitBtn.textContent = '注册';
      switchText.textContent = '已有账号？';
      switchLink.textContent = '立即登录';
    } else {
      nicknameGroup.style.display = 'none';
      submitBtn.textContent = '登录';
      switchText.textContent = '还没有账号？';
      switchLink.textContent = '立即注册';
    }

    this.hideError();
  },

  async submit() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const nickname = document.getElementById('nickname')?.value.trim() || username;

    if (!username || !password) {
      this.showError('请填写用户名和密码');
      return;
    }

    const url = this.isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    const body = this.isRegisterMode
      ? { username, password, nickname }
      : { username, password };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body)
      });

      const data = await res.json();

      if (data.success) {
        window.location.href = '/game.html';
      } else {
        this.showError(data.error || '操作失败');
      }
    } catch (e) {
      this.showError('网络错误，请重试');
    }
  },

  showError(msg) {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
    }
  },

  hideError() {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.style.display = 'none';
    }
  },

  async logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      window.location.href = '/login.html';
    } catch (e) {
      console.error('登出失败:', e);
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.GameAuth.init();
});
