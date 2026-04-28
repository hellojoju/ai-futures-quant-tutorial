/**
 * 对话模块
 */

window.GameChat = {
  // AI助手对话面板状态
  assistantPanel: null,
  isOpen: false,
  messages: [],

  /**
   * 初始化AI助手面板
   */
  initAssistantPanel() {
    // 检查是否已创建
    if (this.assistantPanel) return;

    // 创建面板
    const panel = document.createElement('div');
    panel.className = 'assistant-panel';
    panel.id = 'assistant-panel';
    panel.innerHTML = `
      <div class="assistant-header">
        <span class="assistant-icon">🤖</span>
        <span class="assistant-title">AI助手</span>
        <button class="assistant-close" onclick="window.GameChat.closeAssistant()">×</button>
      </div>
      <div class="assistant-messages" id="assistant-messages">
        <div class="assistant-welcome">
          <div class="assistant-capabilities">
            我可以帮你：
            <ul>
              <li>📝 写策略代码</li>
              <li>📊 分析数据</li>
              <li>📰 查资讯</li>
              <li>✅ 验证策略</li>
              <li>📈 打分评估</li>
            </ul>
          </div>
        </div>
      </div>
      <div class="assistant-input-area">
        <input type="text" id="assistant-input" placeholder="输入你的问题..." />
        <button class="assistant-send" onclick="window.GameChat.sendMessage()">发送</button>
      </div>
    `;

    document.body.appendChild(panel);
    this.assistantPanel = panel;

    // 绑定回车发送
    const input = panel.querySelector('#assistant-input');
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.sendMessage();
      }
    });
  },

  /**
   * 打开AI助手面板
   */
  openAssistant() {
    this.initAssistantPanel();
    this.assistantPanel.classList.add('open');
    this.isOpen = true;

    // 聚焦输入框
    const input = this.assistantPanel.querySelector('#assistant-input');
    input.focus();
  },

  /**
   * 关闭AI助手面板
   */
  closeAssistant() {
    if (this.assistantPanel) {
      this.assistantPanel.classList.remove('open');
      this.isOpen = false;
    }
  },

  /**
   * 发送消息
   */
  async sendMessage() {
    const input = this.assistantPanel.querySelector('#assistant-input');
    const message = input.value.trim();

    if (!message) return;

    // 显示用户消息
    this.addMessage('user', message);
    input.value = '';

    // 显示加载状态
    const loadingId = this.addMessage('assistant', '思考中...', true);

    try {
      // 调用API获取响应
      const result = await window.GameAPI.getAssistantResponse(message);
      const response = result.data;

      // 移除加载状态
      this.removeMessage(loadingId);

      // 显示AI响应
      this.addMessage('assistant', response.content);

      // 如果有代码，特殊渲染
      if (response.hasCode) {
        this.renderCodeBlock(response.content);
      }
    } catch (e) {
      this.removeMessage(loadingId);
      this.addMessage('assistant', '抱歉，处理出错了。请稍后再试。');
    }
  },

  /**
   * 添加消息到对话区域
   */
  addMessage(role, content, isTemp = false) {
    const messagesContainer = this.assistantPanel.querySelector('#assistant-messages');
    const msgEl = document.createElement('div');
    const id = 'msg-' + Date.now();
    msgEl.id = id;
    msgEl.className = `assistant-msg ${role}`;
    msgEl.innerHTML = `
      <div class="msg-avatar">${role === 'user' ? '👤' : '🤖'}</div>
      <div class="msg-content">${this.formatContent(content)}</div>
    `;

    messagesContainer.appendChild(msgEl);

    // 滚动到底部
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    return id;
  },

  /**
   * 移除临时消息
   */
  removeMessage(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  },

  /**
   * 格式化内容（处理代码块）
   */
  formatContent(content) {
    // 简单的代码块处理
    if (content.includes('```')) {
      return content
        .replace(/```python\n/g, '<pre class="code-block"><code>')
        .replace(/```/g, '</code></pre>');
    }
    return content.replace(/\n/g, '<br>');
  },

  /**
   * 渲染代码块（添加复制按钮）
   */
  renderCodeBlock(content) {
    // 后续可以添加复制功能
  },

  /**
   * 清空对话历史
   */
  clearMessages() {
    const container = this.assistantPanel.querySelector('#assistant-messages');
    if (container) {
      container.innerHTML = `
        <div class="assistant-welcome">
          <div class="assistant-capabilities">
            我可以帮你：
            <ul>
              <li>📝 写策略代码</li>
              <li>📊 分析数据</li>
              <li>📰 查资讯</li>
              <li>✅ 验证策略</li>
              <li>📈 打分评估</li>
            </ul>
          </div>
        </div>
      `;
    }
    this.messages = [];
  }
};