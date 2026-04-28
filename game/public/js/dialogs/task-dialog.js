/**
 * 任务对话系统
 * 用于显示老王任务开场/总结对话
 */
class TaskDialog {
  constructor() {
    this.container = null;
    this.isVisible = false;
    this.currentText = '';
    this.typingSpeed = 30; // 打字速度（毫秒/字）
    this.typingTimer = null;
    this.onComplete = null;
  }

  /**
   * 显示任务开场对话
   * @param {Object} quest - 任务对象
   * @param {Function} onStart - 点击开始按钮的回调
   */
  showIntro(quest, onStart) {
    const text = quest.mentor?.intro || '来，开始任务吧。';
    this.show({
      title: quest.name,
      text: text,
      type: 'intro',
      buttonText: '开始任务',
      onComplete: onStart
    });
  }

  /**
   * 显示任务总结对话
   * @param {Object} quest - 任务对象
   * @param {Object} result - 任务结果 {score, grade, passed}
   * @param {Function} onContinue - 点击继续的回调
   */
  showOutro(quest, result, onContinue) {
    const isPass = result.grade !== 'D';
    const outroKey = quest.isGraduation ? (isPass ? 'outroPass' : 'outroFail') : 'outro';
    const text = quest.mentor?.[outroKey] || (isPass ? '任务完成，干得不错。' : '任务失败，再来一次吧。');

    this.show({
      title: `${quest.name} - ${result.grade}级`,
      text: text,
      type: 'outro',
      showRewards: isPass,
      rewards: quest.rewards,
      result: result,
      buttonText: '继续',
      onComplete: onContinue
    });
  }

  /**
   * 显示对话
   * @param {Object} options - 对话选项
   */
  show(options) {
    const { title, text, type, buttonText, onComplete, showRewards, rewards, result } = options;

    // 创建容器
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'task-dialog-overlay';
      document.body.appendChild(this.container);
    }

    // 构建HTML
    let rewardsHtml = '';
    if (showRewards && rewards) {
      rewardsHtml = `
        <div class="task-dialog-rewards">
          <div class="reward-item">✨ 经验值 +${rewards.experience || 0}</div>
          <div class="reward-item">💰 虚拟资金 +¥${rewards.money || 0}</div>
          ${rewards.skillPoints ? `<div class="reward-item">🎯 技能点 +${rewards.skillPoints}</div>` : ''}
          ${rewards.promotion ? `<div class="reward-item promotion">🎉 晋升为${getPositionName(rewards.promotion)}！</div>` : ''}
        </div>
      `;
    }

    let gradeBadge = '';
    if (result) {
      const gradeColors = {
        'S': '#FFD700',
        'A': '#4CAF50',
        'B': '#2196F3',
        'C': '#FF9800',
        'D': '#F44336'
      };
      gradeBadge = `
        <div class="grade-badge" style="background: ${gradeColors[result.grade] || '#666'}">
          ${result.grade}
        </div>
        <div class="score-display">得分: ${result.score}</div>
      `;
    }

    this.container.innerHTML = `
      <div class="task-dialog-backdrop"></div>
      <div class="task-dialog-container">
        <div class="task-dialog-header">
          <h2 class="task-dialog-title">${title}</h2>
          ${gradeBadge}
        </div>
        <div class="task-dialog-content">
          <div class="mentor-avatar">
            <img src="/assets/characters/char_mentor_portrait.png" alt="老王">
          </div>
          <div class="dialog-text-container">
            <div class="mentor-name">老王</div>
            <div class="dialog-text"></div>
            <div class="typing-indicator">▌</div>
          </div>
        </div>
        ${rewardsHtml}
        <div class="task-dialog-footer">
          <button class="task-dialog-btn" disabled>${buttonText || '继续'}</button>
        </div>
      </div>
    `;

    // 显示动画
    requestAnimationFrame(() => {
      this.container.classList.add('visible');
    });

    this.isVisible = true;
    this.onComplete = onComplete;

    // 打字机效果
    const textElement = this.container.querySelector('.dialog-text');
    const typingIndicator = this.container.querySelector('.typing-indicator');
    const button = this.container.querySelector('.task-dialog-btn');

    this.typeText(text, textElement, () => {
      typingIndicator.style.display = 'none';
      button.disabled = false;
    });

    // 按钮点击
    button.addEventListener('click', () => {
      this.hide();
      if (this.onComplete) {
        this.onComplete();
      }
    });

    // 点击跳过打字
    this.container.querySelector('.dialog-text-container').addEventListener('click', () => {
      if (this.typingTimer) {
        clearTimeout(this.typingTimer);
        textElement.textContent = text;
        typingIndicator.style.display = 'none';
        button.disabled = false;
      }
    });
  }

  /**
   * 打字机效果
   */
  typeText(text, element, onComplete) {
    let index = 0;
    this.currentText = text;

    const type = () => {
      if (index < text.length) {
        element.textContent = text.slice(0, index + 1);
        index++;
        this.typingTimer = setTimeout(type, this.typingSpeed);
      } else {
        this.typingTimer = null;
        if (onComplete) onComplete();
      }
    };

    type();
  }

  /**
   * 隐藏对话
   */
  hide() {
    if (!this.container) return;

    this.container.classList.remove('visible');
    setTimeout(() => {
      if (this.container && this.container.parentNode) {
        this.container.parentNode.removeChild(this.container);
      }
      this.container = null;
    }, 300);

    this.isVisible = false;
  }
}

// 辅助函数
function getPositionName(position) {
  const names = {
    'apprentice': '学徒',
    'trader': '交易员',
    'strategist': '策略师',
    'partner': '合伙人'
  };
  return names[position] || position;
}

// 添加样式
(function() {
  const dialogStyle = document.createElement('style');
dialogStyle.textContent = '';
  document.head.appendChild(dialogStyle);
})();

// 导出
window.TaskDialog = new TaskDialog();
