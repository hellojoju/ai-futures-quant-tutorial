/**
 * 任务后复盘面板
 * 展示行为轨迹、风险后果和改进建议。
 */
class PostmortemPanel {
  constructor() {
    this.overlay = null;
    this.resolve = null;
  }

  async show({ quest, summary, submitData, runtimeData }) {
    this.close(false);
    const payload = {
      quest: quest || { name: '任务' },
      summary: summary || { score: 0, grade: 'D', passed: false },
      submitData: submitData || {},
      runtimeData: runtimeData || {}
    };

    return new Promise((resolve) => {
      this.resolve = resolve;
      this.render(payload);
    });
  }

  close(shouldResolve = true) {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    if (shouldResolve && this.resolve) {
      this.resolve();
      this.resolve = null;
    }
  }

  render(payload) {
    const { quest, summary, submitData, runtimeData } = payload;
    const runtime = runtimeData?.runtime || {};
    const interactions = (runtime.interactions || []).slice(-6);
    const pitfallFeedback = submitData?.pitfallFeedback || [];
    const pitfallOutcomes = runtime.pitfallOutcomes || [];
    const marketEvent = submitData?.marketEventConsequence || runtime.marketEvent || null;
    const suggestions = this.buildSuggestions({ summary, interactions, pitfallFeedback, quest });

    const overlay = document.createElement('div');
    overlay.className = 'postmortem-overlay';
    overlay.innerHTML = `
      <div class="postmortem-backdrop"></div>
      <div class="postmortem-card">
        <div class="postmortem-header">
          <div>
            <h3>🧾 任务复盘：${this.escapeHtml(quest.name)}</h3>
            <p>得分 ${summary.score} · 评级 ${summary.grade} · ${summary.passed ? '通过' : '未通过'}</p>
          </div>
          <button class="postmortem-close">✕</button>
        </div>

        <div class="postmortem-section">
          <h4>行为轨迹</h4>
          ${interactions.length > 0 ? interactions.map((item, index) => `
            <div class="postmortem-item">
              <strong>${index + 1}. ${this.formatAction(item.action)}</strong>
              <p>${this.formatData(item.data)}</p>
            </div>
          `).join('') : '<div class="postmortem-empty">未采集到行为记录。</div>'}
        </div>

        <div class="postmortem-section">
          <h4>风险后果</h4>
          ${pitfallFeedback.length > 0 ? pitfallFeedback.map((item) => `
            <div class="postmortem-risk">
              <strong>⚠️ ${this.escapeHtml(item.name || '风险事件')}</strong>
              <p>${this.escapeHtml(item.consequence || '出现了风险暴露')}</p>
              <p class="hint">💡 ${this.escapeHtml(item.learningPoint || '下次先确认规则再执行')}</p>
            </div>
          `).join('') : '<div class="postmortem-empty">本次未触发明显踩坑后果。</div>'}

          ${marketEvent ? `
            <div class="postmortem-risk market">
              <strong>🌪️ 市场事件：${this.escapeHtml(marketEvent.name || '波动事件')}</strong>
              <p>${this.escapeHtml(marketEvent.description || '')}</p>
            </div>
          ` : ''}

          ${pitfallOutcomes.length > 0 ? `
            <div class="postmortem-subline">已评估坑位：${pitfallOutcomes.length} 个</div>
          ` : ''}
        </div>

        <div class="postmortem-section">
          <h4>下一步建议</h4>
          ${suggestions.map((item, index) => `
            <div class="postmortem-suggestion">${index + 1}. ${this.escapeHtml(item)}</div>
          `).join('')}
        </div>

        <div class="postmortem-actions">
          <button class="postmortem-continue">继续</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;

    overlay.querySelector('.postmortem-close')?.addEventListener('click', () => this.close(true));
    overlay.querySelector('.postmortem-continue')?.addEventListener('click', () => this.close(true));
    overlay.querySelector('.postmortem-backdrop')?.addEventListener('click', () => this.close(true));
  }

  buildSuggestions({ summary, interactions, pitfallFeedback, quest }) {
    const suggestions = [];
    const openPos = interactions.find((item) => item.action === 'open_position');
    const hasStopLoss = openPos?.data?.hasStopLoss;

    if (pitfallFeedback.length > 0) {
      suggestions.push('先写出入场与止损计划，再执行下单，避免情绪触发同类错误。');
    }

    if (quest?.id === 'quest_5' && !hasStopLoss) {
      suggestions.push('止损任务中必须先设止损位，再考虑开仓方向与仓位。');
    }

    if ((summary?.score || 0) < 70) {
      suggestions.push('回资料室先核对合约规则和手续费，再重做一次同类任务。');
    } else {
      suggestions.push('保持当前流程，下次重点优化仓位控制与执行纪律。');
    }

    if (suggestions.length === 0) {
      suggestions.push('继续保持过程记录习惯，每次任务后做 3 条复盘结论。');
    }

    return suggestions.slice(0, 3);
  }

  formatAction(action) {
    const map = {
      open_position: '开仓执行',
      trade_validation: '任务校验',
      analyze: '分析动作',
      confirm: '确认动作'
    };
    return map[action] || action || '交互';
  }

  formatData(data) {
    if (!data || typeof data !== 'object') return '无详细参数';
    const fragments = [];
    if (data.direction) fragments.push(`方向 ${data.direction}`);
    if (Number.isFinite(Number(data.quantity))) fragments.push(`数量 ${data.quantity} 手`);
    if (Number.isFinite(Number(data.price))) fragments.push(`价格 ${data.price}`);
    if (data.hasStopLoss !== undefined) fragments.push(`止损 ${data.hasStopLoss ? '已设置' : '未设置'}`);
    if (data.isCorrect !== undefined) fragments.push(`结果 ${data.isCorrect ? '符合任务要求' : '未达标'}`);
    return fragments.join('，') || '已记录执行动作';
  }

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

window.PostmortemPanel = new PostmortemPanel();

(function injectPostmortemStyle() {
  if (document.getElementById('postmortem-style')) return;
  const style = document.createElement('style');
  style.id = 'postmortem-style';
  style.textContent = `
    .postmortem-overlay {
      position: fixed;
      inset: 0;
      z-index: 12000;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .postmortem-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.75);
    }
    .postmortem-card {
      position: relative;
      width: min(760px, 92vw);
      max-height: 84vh;
      overflow-y: auto;
      background: linear-gradient(145deg, #111827, #1f2937);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 14px;
      box-shadow: 0 22px 40px rgba(0, 0, 0, 0.45);
      padding: 16px;
      color: #e2e8f0;
    }
    .postmortem-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.24);
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .postmortem-header h3 {
      margin: 0;
      font-size: 18px;
      color: #f8fafc;
    }
    .postmortem-header p {
      margin: 4px 0 0;
      color: #93c5fd;
      font-size: 13px;
    }
    .postmortem-close {
      border: 1px solid rgba(148, 163, 184, 0.4);
      background: transparent;
      color: #cbd5e1;
      border-radius: 8px;
      padding: 4px 8px;
      cursor: pointer;
    }
    .postmortem-section {
      margin-top: 12px;
    }
    .postmortem-section h4 {
      margin: 0 0 8px 0;
      font-size: 14px;
      color: #bae6fd;
    }
    .postmortem-item,
    .postmortem-risk,
    .postmortem-suggestion {
      border: 1px solid rgba(148, 163, 184, 0.3);
      background: rgba(15, 23, 42, 0.5);
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 7px;
      font-size: 13px;
      line-height: 1.4;
    }
    .postmortem-item strong,
    .postmortem-risk strong {
      color: #f8fafc;
      display: block;
      margin-bottom: 4px;
    }
    .postmortem-risk .hint {
      color: #7dd3fc;
      margin-top: 4px;
    }
    .postmortem-risk.market {
      border-color: rgba(251, 191, 36, 0.45);
    }
    .postmortem-subline {
      font-size: 12px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .postmortem-empty {
      color: #94a3b8;
      font-size: 13px;
      padding: 6px 0;
    }
    .postmortem-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 12px;
    }
    .postmortem-continue {
      border: none;
      border-radius: 8px;
      background: linear-gradient(135deg, #0ea5e9, #22d3ee);
      color: #06283d;
      font-weight: 700;
      padding: 8px 16px;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);
})();
