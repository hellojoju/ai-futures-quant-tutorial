/**
 * 任务工作区面板
 * 根据任务类型显示不同的工作界面
 */
class TaskPanel {
  constructor() {
    this.container = null;
    this.currentQuest = null;
    this.currentScene = 0;
    this.answers = [];
    this.isSubmitting = false;
    this.postmortemQuestIds = new Set(['quest_3', 'quest_5']);
  }

  /**
   * 显示任务面板
   * @param {Object} quest - 任务对象
   */
  async show(quest) {
    this.currentQuest = quest;
    this.answers = [];
    this.currentScene = 0;

    // 创建容器
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'task-panel-overlay';
      document.body.appendChild(this.container);
    }

    // 开始任务API调用
    try {
      await fetch(`/api/quest/${quest.id}/start`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.error('开始任务失败:', error);
    }

    // 根据任务类型渲染界面
    this.renderByType(quest.type);
  }

  /**
   * 根据任务类型渲染界面
   */
  renderByType(type) {
    switch (type) {
      case 'story':
        this.renderStoryTask();
        break;
      case 'quiz':
        this.renderQuizTask();
        break;
      case 'trading':
        this.renderTradingTask();
        break;
      case 'analysis':
        this.renderAnalysisTask();
        break;
      case 'interview':
        this.renderInterviewTask();
        break;
      default:
        this.renderQuizTask();
    }
  }

  /**
   * 渲染剧情探索型任务
   */
  renderStoryTask() {
    const quest = this.currentQuest;
    const scenes = quest.scenes || [];
    const scene = scenes[this.currentScene];

    if (!scene) {
      this.completeTask(100, 'A');
      return;
    }

    this.container.innerHTML = `
      <div class="task-panel-backdrop"></div>
      <div class="task-panel-container story-panel">
        <div class="task-panel-header">
          <h2>${quest.name}</h2>
          <div class="scene-progress">场景 ${this.currentScene + 1}/${scenes.length}</div>
        </div>
        <div class="story-content">
          <div class="story-scene-name">${scene.name}</div>
          <div class="story-mentor-line">
            <span class="mentor-label">老王：</span>
            ${scene.mentorLine}
          </div>
          <div class="story-choices">
            ${scene.choices.map((choice, index) => `
              <button class="story-choice-btn" data-index="${index}">
                ${choice.text}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="story-history">
          ${this.answers.map(a => `<div class="history-item">你说：${a.choice}</div>`).join('')}
        </div>
      </div>
    `;

    this.bindStoryEvents();
  }

  /**
   * 绑定剧情任务事件
   */
  bindStoryEvents() {
    const buttons = this.container.querySelectorAll('.story-choice-btn');
    const scenes = this.currentQuest.scenes;
    const scene = scenes[this.currentScene];

    buttons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        const choice = scene.choices[index];

        // 记录选择
        this.answers.push({
          sceneIndex: this.currentScene,
          choiceIndex: index,
          choice: choice.text,
          correct: choice.correct
        });

        // 显示老王回应
        this.showMentorResponse(choice.response, () => {
          // 检查是否跳转场景
          if (choice.nextScene !== undefined) {
            this.currentScene = scenes.findIndex(s => s.id === choice.nextScene);
          } else if (choice.endScene) {
            this.completeStoryTask();
            return;
          } else {
            this.currentScene++;
          }

          // 渲染下一场景
          if (this.currentScene < scenes.length) {
            this.renderStoryTask();
          } else {
            this.completeStoryTask();
          }
        });
      });
    });
  }

  /**
   * 显示老王回应
   */
  showMentorResponse(text, onComplete) {
    const responseDiv = document.createElement('div');
    responseDiv.className = 'mentor-response-popup';
    responseDiv.innerHTML = `
      <div class="response-content">
        <span class="mentor-label">老王：</span>
        ${text}
      </div>
      <button class="continue-btn">继续</button>
    `;
    this.container.appendChild(responseDiv);

    const btn = responseDiv.querySelector('.continue-btn');
    btn.addEventListener('click', () => {
      responseDiv.remove();
      if (onComplete) onComplete();
    });
  }

  /**
   * 完成剧情任务
   */
  async completeStoryTask() {
    // 计算正确选择比例
    const correctCount = this.answers.filter(a => a.correct).length;
    const totalCount = this.answers.length;
    const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 60;

    const grade = this.getGrade(score);
    await this.completeTask(score, grade);
  }

  /**
   * 渲染知识问答型任务
   */
  renderQuizTask() {
    const quest = this.currentQuest;
    const questions = quest.questions || [];
    const currentQuestion = questions[this.answers.length];

    if (!currentQuestion) {
      this.completeQuizTask();
      return;
    }

    this.container.innerHTML = `
      <div class="task-panel-backdrop"></div>
      <div class="task-panel-container quiz-panel">
        <div class="task-panel-header">
          <h2>${quest.name}</h2>
          <div class="question-progress">问题 ${this.answers.length + 1}/${questions.length}</div>
        </div>
        <div class="quiz-content">
          <div class="variety-card">
            <div class="variety-name">${currentQuestion.variety}</div>
          </div>
          <div class="quiz-question">${currentQuestion.question}</div>
          <textarea class="quiz-answer-input" placeholder="在这里输入你的回答..."></textarea>
          <button class="submit-answer-btn">提交答案</button>
        </div>
        <div class="quiz-hints">
          <div class="hint-title">💡 提示</div>
          <div class="hint-text">关键词：${currentQuestion.keyConcepts?.join('、') || '仔细思考'}</div>
        </div>
      </div>
    `;

    this.bindQuizEvents(currentQuestion);
  }

  /**
   * 绑定问答任务事件
   */
  bindQuizEvents(question) {
    const input = this.container.querySelector('.quiz-answer-input');
    const btn = this.container.querySelector('.submit-answer-btn');

    btn.addEventListener('click', async () => {
      const answer = input.value.trim();
      if (!answer) {
        alert('请输入你的回答');
        return;
      }

      btn.disabled = true;
      btn.textContent = '评分中...';

      // 调用AI评分
      try {
        const response = await fetch('/api/evaluation/grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            questId: this.currentQuest.id,
            questType: 'quiz',
            question: question.question,
            playerAnswer: answer,
            keyConcepts: question.keyConcepts,
            sampleAnswer: question.sampleAnswer
          })
        });

        const result = await response.json();
        if (result.success) {
          this.answers.push({
            question: question.question,
            answer: answer,
            score: result.data.score,
            evaluation: result.data
          });

          // 显示下一个问题或完成
          if (this.answers.length >= this.currentQuest.questions.length) {
            this.completeQuizTask();
          } else {
            this.renderQuizTask();
          }
        }
      } catch (error) {
        console.error('评分失败:', error);
        btn.disabled = false;
        btn.textContent = '提交答案';
      }
    });
  }

  /**
   * 完成问答任务
   */
  async completeQuizTask() {
    const avgScore = this.answers.reduce((sum, a) => sum + a.score, 0) / this.answers.length;
    const grade = this.getGrade(avgScore);
    await this.completeTask(Math.round(avgScore), grade);
  }

  /**
   * 渲染模拟交易型任务
   */
  renderTradingTask() {
    const quest = this.currentQuest;
    const config = quest.taskConfig || {};

    this.container.innerHTML = `
      <div class="task-panel-backdrop"></div>
      <div class="task-panel-container trading-panel">
        <div class="task-panel-header">
          <h2>${quest.name}</h2>
          <div class="task-timer" id="tradingTimer">⏱️ 5:00</div>
        </div>
        <div class="trading-content">
          <div class="task-objectives">
            <h4>任务目标</h4>
            <ul>
              <li>品种：${config.variety || '螺纹钢'}</li>
              <li>方向：${config.direction === 'buy' ? '买入做多' : '卖出做空'}</li>
              <li>数量：${config.quantity || 1} 手</li>
            </ul>
          </div>
          <div class="trading-interface">
            <div class="price-display">
              <span class="current-price">3800</span>
              <span class="price-unit">元/吨</span>
            </div>
            <div class="trading-buttons">
              <button class="trade-btn buy-btn" id="buyBtn">买入做多</button>
              <button class="trade-btn sell-btn" id="sellBtn">卖出做空</button>
            </div>
            <div class="quantity-input">
              <label>数量（手）：</label>
              <input type="number" id="quantityInput" value="${config.quantity || 1}" min="1" max="10">
            </div>
            ${config.stopLossRequired ? `
            <div class="stoploss-input" style="margin-top:12px; display:flex; align-items:center; gap:12px; color:#888;">
              <label>止损价位：</label>
              <input type="number" id="stopLossInput" placeholder="输入止损价格" step="1" style="width:120px; padding:8px; background:rgba(255,255,255,0.1); border:1px solid rgba(255,255,255,0.2); border-radius:4px; color:#fff; text-align:center;">
            </div>` : ''}
          </div>
          <div class="position-info" id="positionInfo" style="display: none;">
            <h4>持仓信息</h4>
            <p>方向：<span id="posDirection">-</span></p>
            <p>数量：<span id="posQuantity">-</span> 手</p>
            <p>开仓价：<span id="posPrice">-</span></p>
            <p>止损价：<span id="posStopLoss">-</span></p>
            <p>浮动盈亏：<span id="posPnL">-</span></p>
          </div>
        </div>
        <div class="trading-hints">
          ${quest.hints?.map(h => `<div class="hint-item">💡 ${h}</div>`).join('') || ''}
        </div>
      </div>
    `;

    this.bindTradingEvents(config);
  }

  /**
   * 绑定交易任务事件
   */
  bindTradingEvents(config) {
    const buyBtn = this.container.querySelector('#buyBtn');
    const sellBtn = this.container.querySelector('#sellBtn');
    const quantityInput = this.container.querySelector('#quantityInput');
    const stopLossInput = this.container.querySelector('#stopLossInput');
    const positionInfo = this.container.querySelector('#positionInfo');

    let position = null;

    buyBtn.addEventListener('click', async () => {
      if (position) {
        alert('已有持仓，请先完成当前任务');
        return;
      }
      if (config.stopLossRequired) {
        const stopLoss = parseFloat(stopLossInput?.value);
        if (!stopLoss || isNaN(stopLoss)) {
          alert('请设置止损价位');
          return;
        }
      }
      position = {
        direction: 'buy',
        quantity: parseInt(quantityInput.value) || 1,
        price: 3800,
        stopLoss: stopLossInput ? parseFloat(stopLossInput.value) : null
      };
      await this.recordQuestInteract('open_position', {
        direction: position.direction,
        quantity: position.quantity,
        price: position.price,
        stopLoss: position.stopLoss,
        hasStopLoss: Boolean(position.stopLoss),
        positionSize: Math.min(100, position.quantity * 20),
        leverage: config.leverage || 3,
        participate: true
      });
      this.showPosition(position);
      this.checkTradingCompletion(position, config);
    });

    sellBtn.addEventListener('click', async () => {
      if (position) {
        alert('已有持仓，请先完成当前任务');
        return;
      }
      if (config.stopLossRequired) {
        const stopLoss = parseFloat(stopLossInput?.value);
        if (!stopLoss || isNaN(stopLoss)) {
          alert('请设置止损价位');
          return;
        }
      }
      position = {
        direction: 'sell',
        quantity: parseInt(quantityInput.value) || 1,
        price: 3800,
        stopLoss: stopLossInput ? parseFloat(stopLossInput.value) : null
      };
      await this.recordQuestInteract('open_position', {
        direction: position.direction,
        quantity: position.quantity,
        price: position.price,
        stopLoss: position.stopLoss,
        hasStopLoss: Boolean(position.stopLoss),
        positionSize: Math.min(100, position.quantity * 20),
        leverage: config.leverage || 3,
        participate: true
      });
      this.showPosition(position);
      this.checkTradingCompletion(position, config);
    });
  }

  /**
   * 显示持仓信息
   */
  showPosition(position) {
    const positionInfo = this.container.querySelector('#positionInfo');
    positionInfo.style.display = 'block';

    this.container.querySelector('#posDirection').textContent = position.direction === 'buy' ? '做多' : '做空';
    this.container.querySelector('#posQuantity').textContent = position.quantity;
    this.container.querySelector('#posPrice').textContent = position.price;

    const stopLossEl = this.container.querySelector('#posStopLoss');
    if (position.stopLoss && stopLossEl) {
      stopLossEl.textContent = position.stopLoss;
    }
  }

  /**
   * 检查交易任务是否完成
   */
  checkTradingCompletion(position, config) {
    // Map config direction to actual button action
    const expectedAction = config.direction === 'long' ? 'buy' : config.direction === 'short' ? 'sell' : config.direction;
    let isCorrect = position.direction === expectedAction &&
                    position.quantity === config.quantity;

    if (isCorrect && config.stopLossRequired) {
      isCorrect = position.stopLoss && !isNaN(position.stopLoss);
    }

    this.recordQuestInteract('trade_validation', {
      expectedDirection: expectedAction,
      actualDirection: position.direction,
      expectedQuantity: config.quantity,
      actualQuantity: position.quantity,
      stopLossRequired: Boolean(config.stopLossRequired),
      hasStopLoss: Boolean(position.stopLoss),
      isCorrect
    });

    if (isCorrect) {
      setTimeout(() => {
        this.completeTask(100, 'A');
      }, 1000);
    }
  }

  /**
   * 渲染分析研究型任务
   */
  renderAnalysisTask() {
    const quest = this.currentQuest;

    this.container.innerHTML = `
      <div class="task-panel-backdrop"></div>
      <div class="task-panel-container analysis-panel">
        <div class="task-panel-header">
          <h2>${quest.name}</h2>
        </div>
        <div class="analysis-content">
          <div class="chart-placeholder">
            <div class="mock-chart">
              <div class="chart-title">螺纹钢 RB 主连 - 1小时K线</div>
              <div class="chart-bars">
                ${this.generateMockChart()}
              </div>
            </div>
          </div>
          <div class="analysis-input">
            <h4>📝 分析报告</h4>
            <p class="analysis-prompt">${quest.analysisPrompt || '请分析行情走势'}</p>
            <textarea class="analysis-textarea" placeholder="写下你的分析（${quest.minWords || 50}-${quest.maxWords || 200}字）..."></textarea>
            <div class="word-count">字数：<span id="wordCount">0</span></div>
            <button class="submit-analysis-btn">提交分析</button>
          </div>
        </div>
      </div>
    `;

    this.bindAnalysisEvents(quest);
  }

  /**
   * 生成模拟K线图
   */
  generateMockChart() {
    let bars = '';
    for (let i = 0; i < 20; i++) {
      const height = 30 + Math.random() * 70;
      const isUp = Math.random() > 0.5;
      const color = isUp ? '#4CAF50' : '#F44336';
      bars += `<div class="chart-bar" style="height: ${height}px; background: ${color}"></div>`;
    }
    return bars;
  }

  /**
   * 绑定分析任务事件
   */
  bindAnalysisEvents(quest) {
    const textarea = this.container.querySelector('.analysis-textarea');
    const wordCount = this.container.querySelector('#wordCount');
    const submitBtn = this.container.querySelector('.submit-analysis-btn');

    textarea.addEventListener('input', () => {
      wordCount.textContent = textarea.value.length;
    });

    submitBtn.addEventListener('click', async () => {
      const text = textarea.value.trim();
      if (text.length < (quest.minWords || 50)) {
        alert(`分析报告至少需要${quest.minWords || 50}字`);
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = '评分中...';

      try {
        const response = await fetch('/api/evaluation/grade-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            questId: quest.id,
            report: text
          })
        });

        const result = await response.json();
        if (result.success) {
          await this.completeTask(result.data.score, result.data.grade);
        }
      } catch (error) {
        console.error('评分失败:', error);
        submitBtn.disabled = false;
        submitBtn.textContent = '提交分析';
      }
    });
  }

  /**
   * 渲染面试考核型任务
   */
  renderInterviewTask() {
    const quest = this.currentQuest;
    const questions = quest.questions || [];
    const currentQuestion = questions[this.answers.length];

    if (!currentQuestion) {
      this.completeInterviewTask();
      return;
    }

    this.container.innerHTML = `
      <div class="task-panel-backdrop"></div>
      <div class="task-panel-container interview-panel">
        <div class="task-panel-header">
          <h2>🎓 ${quest.name}</h2>
          <div class="interview-progress">问题 ${this.answers.length + 1}/${questions.length}</div>
        </div>
        <div class="interview-content">
          <div class="mentor-question">
            <div class="mentor-avatar-small">👴</div>
            <div class="question-bubble">
              <span class="mentor-label">老王：</span>
              ${currentQuestion.question}
            </div>
          </div>
          <textarea class="interview-answer-input" placeholder="输入你的回答..."></textarea>
          <button class="submit-interview-btn">回答</button>
        </div>
      </div>
    `;

    this.bindInterviewEvents(currentQuestion);
  }

  /**
   * 绑定面试任务事件
   */
  bindInterviewEvents(question) {
    const input = this.container.querySelector('.interview-answer-input');
    const btn = this.container.querySelector('.submit-interview-btn');

    btn.addEventListener('click', async () => {
      const answer = input.value.trim();
      if (!answer) {
        alert('请输入你的回答');
        return;
      }

      btn.disabled = true;
      btn.textContent = '评分中...';

      try {
        const response = await fetch('/api/evaluation/grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            questId: this.currentQuest.id,
            questType: 'interview',
            question: question.question,
            playerAnswer: answer,
            keyConcepts: question.keyConcepts,
            sampleAnswer: question.sampleAnswer
          })
        });

        const result = await response.json();
        if (result.success) {
          this.answers.push({
            question: question.question,
            answer: answer,
            score: result.data.score,
            evaluation: result.data
          });

          if (this.answers.length >= this.currentQuest.questions.length) {
            this.completeInterviewTask();
          } else {
            this.renderInterviewTask();
          }
        }
      } catch (error) {
        console.error('评分失败:', error);
        btn.disabled = false;
        btn.textContent = '回答';
      }
    });
  }

  /**
   * 完成面试任务
   */
  async completeInterviewTask() {
    const avgScore = this.answers.reduce((sum, a) => sum + a.score, 0) / this.answers.length;
    const grade = this.getGrade(avgScore);
    const canPromote = avgScore >= 60;

    await this.completeTask(Math.round(avgScore), grade, canPromote);
  }

  /**
   * 完成任务
   */
  async completeTask(score, grade, canPromote = true) {
    try {
      const response = await fetch(`/api/quest/${this.currentQuest.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          answers: this.answers,
          score: score,
          grade: grade,
          evaluation: { canPromote }
        })
      });

      const result = await response.json();
      if (result.success) {
        this.hide();

        const summary = {
          score,
          grade,
          passed: grade !== 'D'
        };

        if (this.shouldShowPostmortem(this.currentQuest?.id) && window.PostmortemPanel) {
          try {
            const runtimeData = await this.getQuestRuntime(this.currentQuest.id);
            await window.PostmortemPanel.show({
              quest: this.currentQuest,
              summary,
              submitData: result.data || {},
              runtimeData
            });
          } catch (error) {
            console.warn('加载 postmortem 失败，降级到默认完成弹窗:', error);
          }
        }

        // 显示任务完成对话
        window.TaskDialog.showOutro(this.currentQuest, {
          score: summary.score,
          grade: summary.grade,
          passed: summary.passed
        }, () => {
          // 刷新游戏状态
          if (window.GameState) {
            window.GameState.reload();
          }
        });
      }
    } catch (error) {
      console.error('提交任务失败:', error);
    }
  }

  /**
   * 隐藏任务面板
   */
  hide() {
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
  }

  /**
   * 获取评分等级
   */
  getGrade(score) {
    if (score >= 90) return 'S';
    if (score >= 70) return 'A';
    if (score >= 60) return 'B';
    if (score >= 50) return 'C';
    return 'D';
  }

  shouldShowPostmortem(questId) {
    return this.postmortemQuestIds.has(questId);
  }

  async getQuestRuntime(questId) {
    const response = await fetch(`/api/quest/${questId}/runtime`, {
      credentials: 'include'
    });
    if (!response.ok) {
      throw new Error(`获取 runtime 失败: ${response.status}`);
    }
    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || '获取 runtime 失败');
    }
    return result.data;
  }

  async recordQuestInteract(action, data = {}) {
    if (!this.currentQuest?.id) return;
    try {
      await fetch(`/api/quest/${this.currentQuest.id}/interact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action, data })
      });
    } catch (error) {
      console.warn('记录任务交互失败:', error);
    }
  }
}

// 添加样式
(function() {
const panelStyle = document.createElement('style');
panelStyle.textContent = '';
document.head.appendChild(panelStyle);
})();

// 导出
window.TaskPanel = new TaskPanel();
