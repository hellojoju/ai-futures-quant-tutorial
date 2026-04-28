/**
 * API 通信模块
 * 与后端服务通信（Session 认证）
 */

window.GameAPI = {
  baseUrl: '/api',

  /**
   * 初始化
   */
  async init() {
    return null; // Session 认证，无需用户 ID
  },

  /**
   * 获取请求头
   */
  getHeaders() {
    return { 'Content-Type': 'application/json' };
  },

  /**
   * 通用请求
   */
  async request(endpoint, options = {}) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      credentials: 'include',
      headers: this.getHeaders(),
      ...options
    });

    if (!response.ok) {
      const error = new Error(`API Error: ${response.status}`);
      error.status = response.status;
      try {
        error.payload = await response.json();
      } catch (_e) {
        error.payload = null;
      }
      throw error;
    }

    return response.json();
  },

  /**
   * GET 请求
   */
  async get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  /**
   * POST 请求
   */
  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data ?? {})
    });
  },

  /**
   * PUT 请求
   */
  async put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data ?? {})
    });
  },

  /**
   * PATCH 请求
   */
  async patch(endpoint, data) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data ?? {})
    });
  },

  /**
   * DELETE 请求
   */
  async delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },

  // ========== 用户 API ==========

  async createGuestSession() {
    return this.post('/auth/guest', {});
  },

  async getUser() {
    return this.get('/user');
  },

  async updateUser(data) {
    return this.put('/user', data);
  },

  async updateUserPath(path, value) {
    return this.patch('/user/path', { path, value });
  },

  async appendRecord(path, value) {
    return this.post('/user/record', { path, value });
  },

  async bankruptcy(reliefAmount = 5000) {
    return this.post('/user/bankruptcy', { reliefAmount });
  },

  // ========== 市场 API ==========

  async getMarket() {
    return this.get('/market');
  },

  async getMarketDay() {
    return this.get('/market/day');
  },

  // ========== 行情抓取控制 API ==========

  async getMarketFeedStatus() {
    return this.get('/market/feed/status');
  },

  async toggleMarketFeed(action) {
    return this.post('/market/feed/toggle', { action });
  },

  async getLibraryInfo(params = {}) {
    const query = new URLSearchParams();
    if (params.code) query.set('code', params.code);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.get(`/market/library${suffix}`);
  },

  async getVariety(code) {
    return this.get(`/market/${code}`);
  },

  // ========== 对话 API ==========

  async getMentorDialog(type, data = {}) {
    return this.post('/chat/mentor', { type, data });
  },

  async getAssistantResponse(userInput, context = null) {
    return this.post('/chat/assistant', { userInput, context });
  },

  async getAssistantCapabilities() {
    return this.get('/chat/assistant/capabilities');
  },

  async unlockSkill(branch, skillId) {
    return this.post('/skills/unlock', { branch, skillId });
  },

  // ========== 剧情 API ==========

  async getSideQuests() {
    return this.get('/quest/side-quests/list');
  },

  // ========== 交易 API ==========

  async getPositions() {
    return this.get('/trading/positions');
  },

  async buy(code, volume, price = null) {
    return this.post('/trading/buy', { code, volume, price });
  },

  async sell(code, volume, price = null) {
    return this.post('/trading/sell', { code, volume, price });
  },

  async getPrice(code) {
    return this.get(`/trading/price/${code}`);
  },

  async getPrices() {
    return this.get('/trading/prices');
  }
};
