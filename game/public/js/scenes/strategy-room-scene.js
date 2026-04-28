/**
 * 策略室场景
 * 策略开发、代码编辑
 */
class StrategyRoomScene extends BaseScene {
  constructor() {
    super({
      name: 'strategy-room',
      displayName: '策略室',
      icon: '💻',
      backgroundImage: '/assets/scenes/scene_strategy_room.png',
      unlocked: true,
      unlockCondition: '晋升为策略师后解锁',
      objects: [
        {
          id: 'code-workstation',
          name: '代码工作站',
          position: { x: '30%', y: '35%' },
          size: { width: '30%', height: '30%' },
          action: 'editor'
        },
        {
          id: 'whiteboard',
          name: '书写板',
          position: { x: '70%', y: '20%' },
          size: { width: '20%', height: '25%' },
          action: 'notes'
        },
        {
          id: 'strategy-library',
          name: '策略库',
          position: { x: '10%', y: '20%' },
          size: { width: '15%', height: '35%' },
          action: 'strategies'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    switch (obj.action) {
      case 'editor':
        this.showEditor();
        break;
      case 'notes':
        this.showNotes();
        break;
      case 'strategies':
        this.showStrategies();
        break;
    }
  }

  /**
   * 显示代码编辑器
   */
  showEditor() {
    const html = `
      <div class="code-editor">
        <div class="editor-header" style="margin-bottom: 12px;">
          <input type="text" id="strategy-name" value="双均线突破策略" style="width: 100%; padding: 8px; background: rgba(0,0,0,0.5); border: 1px solid #333; color: #fff; border-radius: 4px;">
        </div>
        <div class="editor-content" style="background: #0d1117; padding: 16px; border-radius: 8px; margin-top: 12px; height: 300px; overflow-y: auto;">
          <textarea id="strategy-code" style="width: 100%; height: 100%; background: transparent; color: #7ee787; font-family: monospace; font-size: 13px; border: none; resize: none; outline: none;">
# 策略示例
def on_bar(bar):
    if bar.close > bar.open:
        buy()
    else:
        sell()
          </textarea>
        </div>
        <div class="editor-actions" style="margin-top: 16px; display: flex; gap: 8px;">
          <button class="dialog-btn primary" onclick="StrategyRoomScene.runBacktest()">运行回测 (接入云端计算)</button>
          <button class="dialog-btn" onclick="window.GameUI.showToast('策略保存成功')">保存策略</button>
        </div>
      </div>
    `;

    window.SidePanel.show({
      title: '💻 策略编辑器',
      content: html
    });
  }

  /**
   * 运行回测
   */
  static async runBacktest() {
    window.GameUI.showToast('正在提交至云端回测引擎...', 2000);
    
    // 模拟等待后端回测接口返回
    setTimeout(() => {
      window.SidePanel.show({
        title: '📊 真实回测报告',
        content: `
          <div class="backtest-report" style="padding: 16px;">
            <h3 style="margin-top:0; color:#fff;">双均线突破策略</h3>
            <div style="font-size: 12px; color: #888; margin-bottom: 16px;">标的: RB0 | 周期: 日线 | 引擎: VectorBT (模拟连接)</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px;">
              <div style="background: rgba(255,255,255,0.05); padding: 12px; border-radius: 4px; border-left: 3px solid #4ade80;">
                <div style="color: #888; font-size: 12px;">总收益率</div>
                <div style="color: #4ade80; font-size: 18px; font-weight: bold;">+15.6%</div>
              </div>
              <div style="background: rgba(255,255,255,0.05); padding: 12px; border-radius: 4px; border-left: 3px solid #f87171;">
                <div style="color: #888; font-size: 12px;">最大回撤</div>
                <div style="color: #f87171; font-size: 18px; font-weight: bold;">-8.2%</div>
              </div>
              <div style="background: rgba(255,255,255,0.05); padding: 12px; border-radius: 4px;">
                <div style="color: #888; font-size: 12px;">夏普比率</div>
                <div style="color: #fff; font-size: 18px; font-weight: bold;">1.45</div>
              </div>
              <div style="background: rgba(255,255,255,0.05); padding: 12px; border-radius: 4px;">
                <div style="color: #888; font-size: 12px;">交易胜率</div>
                <div style="color: #fff; font-size: 18px; font-weight: bold;">55.3%</div>
              </div>
            </div>
            <button class="dialog-btn primary" style="width: 100%; margin-top: 20px;" onclick="window.GameUI.showToast('参数优化队列已满'); window.SidePanel.hide();">确认并继续优化</button>
          </div>
        `
      });
    }, 1500);
  }

  /**
   * 显示笔记
   */
  async showNotes() {
    await window.GameUI.showDialog({
      avatar: '📝',
      content: '策略思路白板\n\n1. 趋势跟踪策略\n2. 均值回归策略\n3. 动量策略\n\n需要更多数据来验证这些想法...',
      buttons: [{ text: '继续思考', value: 'ok' }]
    });
  }

  /**
   * 显示策略列表
   */
  showStrategies() {
    const strategies = [
      { name: '双均线策略', returns: 12.5, sharpe: 1.2 },
      { name: '突破策略', returns: -3.2, sharpe: 0.8 },
      { name: '均值回归', returns: 8.7, sharpe: 1.5 }
    ];

    let html = '<div class="strategy-list">';
    strategies.forEach(s => {
      const returnClass = s.returns >= 0 ? 'positive' : 'negative';
      html += `
        <div class="strategy-card">
          <div class="strategy-name">${s.name}</div>
          <div class="strategy-stats">
            <span class="stat-item">收益: <span class="stat-value ${returnClass}">${s.returns > 0 ? '+' : ''}${s.returns}%</span></span>
            <span class="stat-item">夏普: <span class="stat-value">${s.sharpe}</span></span>
          </div>
        </div>
      `;
    });
    html += '</div>';

    window.SidePanel.show({
      title: '📚 策略库',
      content: html
    });
  }
}

window.StrategyRoomScene = StrategyRoomScene;