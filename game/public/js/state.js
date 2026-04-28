/**
 * 状态管理模块
 * 管理游戏全局状态，与 API 通信
 */

window.GameState = {
  _data: null,
  _listeners: [],
  _loaded: false,

  /**
   * 初始化状态（从 API 加载）
   */
  async init() {
    await window.GameAPI.init();
    const guestResult = await window.GameAPI.createGuestSession();
    const result = await window.GameAPI.getUser();
    const isNew = Boolean(guestResult?.isNew || result?.isNew);

    this._data = result.data;
    this._loaded = true;
    this._notify('init', { isNew });

    // 开启全局心跳，定期拉取状态
    if (!this._heartbeat) {
      this._heartbeat = setInterval(() => this.reload(), 5000);
    }

    return isNew;
  },

  /**
   * 检查是否已加载
   */
  isLoaded() {
    return this._loaded;
  },

  /**
   * 获取当前状态
   */
  get() {
    return this._data;
  },

  /**
   * 获取状态的特定部分
   */
  getPath(path) {
    if (!this._data) return undefined;
    const parts = path.split('.');
    let current = this._data;
    for (const part of parts) {
      if (current == null) return undefined;
      current = current[part];
    }
    return current;
  },

  /**
   * 订阅状态变化
   */
  subscribe(callback) {
    this._listeners.push(callback);
    return () => {
      this._listeners = this._listeners.filter(l => l !== callback);
    };
  },

  /**
   * 通知所有订阅者
   */
  _notify(event, eventData = null) {
    for (const listener of this._listeners) {
      listener(event, eventData, this._data);
    }
  },

  /**
   * 更新状态并持久化
   */
  async set(path, value) {
    const result = await window.GameAPI.updateUserPath(path, value);
    this._data = result.data;
    this._notify(`update:${path}`, value);
    return this._data;
  },

  /**
   * 批量更新状态
   */
  async setMultiple(updates) {
    for (const [path, value] of Object.entries(updates)) {
      await window.GameAPI.updateUserPath(path, value);
    }
    // 重新获取完整数据
    const result = await window.GameAPI.getUser();
    this._data = result.data;
    this._notify('update:batch', updates);
    return this._data;
  },

  /**
   * 追加记录到数组
   */
  async append(path, item) {
    const result = await window.GameAPI.appendRecord(path, item);
    this._data = result.data;
    this._notify(`append:${path}`, item);
    return this._data;
  },

  /**
   * 获取当前职位信息
   */
  getPosition() {
    const positions = {
      apprentice: { displayName: '学徒', level: 1, icon: '🌱' },
      trader: { displayName: '交易员', level: 2, icon: '📈' },
      strategist: { displayName: '策略师', level: 3, icon: '🎯' },
      leader: { displayName: '团队负责人', level: 4, icon: '👑' },
      team_leader: { displayName: '团队负责人', level: 4, icon: '👑' },
      partner: { displayName: '合伙人', level: 5, icon: '🏆' }
    };

    const current = this._data?.user?.position || 'apprentice';
    return {
      name: current,
      ...positions[current]
    };
  },

  /**
   * 获取晋升进度
   */
  getPromotionProgress() {
    const position = this._data?.user?.position || 'apprentice';
    const completedTasks = this._data?.tasks?.completed?.length || 0;
    const skillCount = this._countSkills();

    const requirements = {
      apprentice: { tasks: 6, skills: 2 },
      trader: { tasks: 8, skills: 5 },
      strategist: { tasks: 10, skills: 8 },
      leader: { tasks: 6, skills: 12 },
      team_leader: { tasks: 6, skills: 12 },
      partner: { tasks: 4, skills: 15 }
    };

    const req = requirements[position] || requirements.apprentice;
    return {
      tasksProgress: Math.min(completedTasks / req.tasks, 1),
      skillsProgress: Math.min(skillCount / req.skills, 1),
      canPromote: completedTasks >= req.tasks && skillCount >= req.skills
    };
  },

  /**
   * 统计已点亮技能数量
   */
  _countSkills() {
    const skills = this._data?.skills || {};
    let count = 0;
    for (const branch of Object.values(skills)) {
      if (Array.isArray(branch)) {
        count += branch.length;
      }
    }
    return count;
  },

  /**
   * 破产重置
   */
  async bankruptcy(reliefAmount = 5000) {
    const result = await window.GameAPI.bankruptcy(reliefAmount);
    this._data = result.data;
    this._notify('bankruptcy', { reliefAmount });
    return this._data;
  },

  /**
   * 重新加载状态
   */
  async reload() {
    const oldBankruptcies = this._data?.records?.bankruptcies || 0;
    console.log('[GameState] reload 开始, oldBankruptcies:', oldBankruptcies);
    let result = null;

    try {
      result = await window.GameAPI.getUser();
    } catch (error) {
      if (error?.status !== 401) {
        throw error;
      }
      await window.GameAPI.createGuestSession();
      result = await window.GameAPI.getUser();
    }

    this._data = result.data;
    const newBankruptcies = this._data?.records?.bankruptcies || 0;
    console.log('[GameState] reload 结束, newBankruptcies:', newBankruptcies);
    
    this._notify('reload');

    // 检测爆仓事件
    if (newBankruptcies > oldBankruptcies) {
      console.log('[GameState] 检测到爆仓事件，弹出警告！');
      this._handleLiquidationEvent();
    }

    return this._data;
  },

  /**
   * 处理爆仓弹窗
   */
  _handleLiquidationEvent() {
    if (window.GameUI && window.GameUI.showDialog) {
      window.GameUI.showDialog({
        avatar: '🚨',
        content: '⚠️ 账户爆仓警告！\n\n你的账户保证金已穿仓！由于市场剧烈波动或仓位过重，你的持仓已被系统强制平仓。\n\n老王: "风控是生命线！你这瞎搞，底裤都亏没了！"',
        buttons: [
          { text: '承认错误', value: 'ok', primary: true }
        ]
      });
    }
  }
};
