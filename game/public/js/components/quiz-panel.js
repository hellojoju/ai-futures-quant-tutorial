/**
 * 问答任务面板
 * 用于 quiz 类型任务的问答交互流程
 */
class QuizPanel {
  constructor() {
    this.currentQuestion = 0;
    this.questions = [];
    this.answers = [];
    this.quest = null;
    this.overlay = null;
  }

  /**
   * 启动问答面板
   */
  async start(quest) {
    this.quest = quest;
    this.questions = quest.questions || [];
    this.answers = new Array(this.questions.length).fill('');
    this.currentQuestion = 0;

    this.render();
    this.bindEvents();
  }

  /**
   * 渲染面板
   */
  render() {
    if (this.overlay) {
      this.overlay.remove();
    }

    const overlay = document.createElement('div');
    overlay.className = 'quiz-panel-overlay';

    const panel = document.createElement('div');
    panel.className = 'quiz-panel';

    const q = this.questions[this.currentQuestion];
    const progress = this.currentQuestion + 1;
    const total = this.questions.length;

    panel.innerHTML = `
      <div class="quiz-panel-header">
        <h3 class="quiz-panel-title">${this.quest.name}</h3>
        <button class="quiz-close" type="button">✕</button>
      </div>
      <div class="quiz-progress">
        <div class="quiz-progress-head">
          <span>进度</span>
          <span>${progress} / ${total}</span>
        </div>
        <div class="quiz-progress-bar">
          <div class="quiz-progress-fill" style="width:${(progress / total) * 100}%;"></div>
        </div>
      </div>
      <div class="quiz-question-card">
        <div class="quiz-variety">📌 ${q.variety}</div>
        <p class="quiz-question-text">${q.question}</p>
        <div class="quiz-keywords">
          <div class="quiz-keywords-title">答题提示：尽量覆盖这些关键概念</div>
          <div class="quiz-keywords-list">
            ${q.keyConcepts.map(c => `<span class="quiz-keyword">${c}</span>`).join('')}
          </div>
        </div>
      </div>
      <textarea class="quiz-answer-input" placeholder="请输入你的答案...">${this.answers[this.currentQuestion]}</textarea>
      <div class="quiz-panel-footer">
        <button class="quiz-btn quiz-prev" ${this.currentQuestion === 0 ? 'disabled' : ''}>上一题</button>
        <div class="quiz-footer-actions">
          <button class="quiz-btn quiz-skip" type="button">跳过</button>
          <button class="quiz-btn quiz-next primary" type="button">${this.currentQuestion === total - 1 ? '提交答案' : '下一题'}</button>
        </div>
      </div>
    `;

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    this.overlay = overlay;

    // Focus textarea
    setTimeout(() => {
      const textarea = overlay.querySelector('.quiz-answer-input');
      if (textarea) textarea.focus();
    }, 100);
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    if (!this.overlay) return;

    this.overlay.querySelector('.quiz-close').addEventListener('click', () => {
      this.close();
    });

    this.overlay.querySelector('.quiz-prev').addEventListener('click', () => {
      this.saveCurrentAnswer();
      if (this.currentQuestion > 0) {
        this.currentQuestion--;
        this.render();
        this.bindEvents();
      }
    });

    this.overlay.querySelector('.quiz-skip').addEventListener('click', () => {
      this.saveCurrentAnswer();
      if (this.currentQuestion < this.questions.length - 1) {
        this.currentQuestion++;
        this.render();
        this.bindEvents();
      }
    });

    this.overlay.querySelector('.quiz-next').addEventListener('click', async () => {
      this.saveCurrentAnswer();
      if (this.currentQuestion < this.questions.length - 1) {
        this.currentQuestion++;
        this.render();
        this.bindEvents();
      } else {
        await this.submit();
      }
    });
  }

  /**
   * 保存当前答案
   */
  saveCurrentAnswer() {
    const textarea = this.overlay?.querySelector('.quiz-answer-input');
    if (textarea) {
      this.answers[this.currentQuestion] = textarea.value.trim();
    }
  }

  /**
   * 评分
   */
  evaluate() {
    let totalScore = 0;
    let maxScore = 0;
    const evaluations = [];

    this.questions.forEach((q, i) => {
      const answer = this.answers[i] || '';
      if (!answer) {
        evaluations.push({ questionIndex: i, score: 0, maxScore: q.keyConcepts.length, feedback: '未作答' });
        maxScore += q.keyConcepts.length;
        return;
      }

      let matched = 0;
      const matchedConcepts = [];
      q.keyConcepts.forEach(concept => {
        if (answer.includes(concept)) {
          matched++;
          matchedConcepts.push(concept);
        }
      });

      const score = matched;
      totalScore += score;
      maxScore += q.keyConcepts.length;

      evaluations.push({
        questionIndex: i,
        score,
        maxScore: q.keyConcepts.length,
        matchedConcepts,
        feedback: matched === q.keyConcepts.length
          ? '完美！涵盖了所有关键点'
          : matched > 0
            ? `答对了部分要点：${matchedConcepts.join('、')}`
            : '答案中没有匹配到关键概念'
      });
    });

    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    return { score: totalScore, maxScore, percentage, evaluations };
  }

  /**
   * 提交答案
   */
  async submit() {
    this.saveCurrentAnswer();

    const result = this.evaluate();
    const passed = result.percentage >= (this.quest.completionCriteria?.minScore || 60);
    const answeredCount = this.answers.filter(a => a.length > 0).length;
    const minQuestions = this.quest.completionCriteria?.minQuestionsAnswered || 1;

    if (!passed && answeredCount < minQuestions) {
      await window.GameUI.showDialog({
        avatar: '👨',
        content: '答得不太理想啊，要不先复习一下再来？',
        buttons: [{ text: '好的', value: 'ok' }]
      });
      this.close();
      return;
    }

    try {
      const response = await fetch(`/api/quest/${this.quest.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          answers: this.answers,
          score: result.percentage,
          grade: passed ? 'pass' : 'fail',
          evaluation: result.evaluations.map(e => ({
            question: this.questions[e.questionIndex]?.variety || '',
            score: e.score,
            maxScore: e.maxScore,
            feedback: e.feedback
          }))
        })
      });

      const submitResult = await response.json();

      if (!submitResult.success) {
        console.error('提交失败:', submitResult.error);
        return;
      }

      // 显示结果
      const outro = this.quest.mentor?.outro || '不错，继续加油！';
      const data = submitResult.data || {};

      // 构建坑位后果提示
      let pitfallWarning = '';
      if (data.hasPitfall) {
        const lines = [];
        if (data.pitfallFeedback && data.pitfallFeedback.length > 0) {
          for (const pf of data.pitfallFeedback) {
            lines.push(`⚠️ ${pf.consequence}`);
            lines.push(`  💡 ${pf.learningPoint}`);
          }
        }
        if (data.marketEventConsequence) {
          lines.push(`🌪️ 黑天鹅事件：${data.marketEventConsequence.name}`);
          lines.push(`  ${data.marketEventConsequence.description}`);
        }
        if (lines.length > 0) {
          pitfallWarning = '\n--- 事后复盘 ---\n' + lines.join('\n') + '\n';
        }
      }

      // 构建惩罚提示
      let penaltyNote = '';
      if (data.rewards?.penalty) {
        penaltyNote = `\n（因踩坑，奖励扣除 ¥${data.rewards.penalty}，经验 ×0.8）`;
      }

      const dialogResult = await window.GameUI.showDialog({
        avatar: '👨',
        content: `得分：${result.percentage}分（${result.score}/${result.maxScore}）${penaltyNote}\n\n${outro}${pitfallWarning}`,
        buttons: [{ text: '查看奖励', value: 'reward', primary: true }]
      });

      if (dialogResult === 'reward' && submitResult.data?.rewards) {
        const rewards = submitResult.data.rewards;
        const rewardItems = [];
        if (rewards.experience) rewardItems.push({ icon: '⭐', text: `经验值 +${rewards.experience}` });
        if (rewards.money) rewardItems.push({ icon: '💰', text: `虚拟资金 +¥${rewards.money}` });
        if (rewards.skillPoints) rewardItems.push({ icon: '🌟', text: `技能点 +${rewards.skillPoints}` });

        window.GameUI.showReward({ title: '任务完成', items: rewardItems });

        // 刷新游戏状态
        if (window.GameState) {
          await window.GameState.init();
        }
        if (window.Game && window.Game.renderContent) {
          window.Game.renderContent();
        }
      }
    } catch (error) {
      console.error('提交答案失败:', error);
    }

    this.close();
  }

  /**
   * 关闭面板
   */
  close() {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
  }
}

window.QuizPanel = new QuizPanel();
