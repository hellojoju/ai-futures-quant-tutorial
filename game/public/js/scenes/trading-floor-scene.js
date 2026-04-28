/**
 * 交易大厅场景
 * 实时行情、交易操作
 */
class TradingFloorScene extends BaseScene {
  constructor() {
    super({
      name: 'trading-floor',
      displayName: '交易大厅',
      icon: '📈',
      backgroundImage: '/assets/scenes/scene_trading_floor.png',
      unlocked: true,
      unlockCondition: '晋升为交易员后解锁',
      objects: [
        {
          id: 'main-screen',
          name: '行情大屏',
          position: { x: '20%', y: '10%' },
          size: { width: '60%', height: '30%' },
          action: 'market'
        },
        {
          id: 'trading-terminal',
          name: '交易终端',
          position: { x: '30%', y: '50%' },
          size: { width: '25%', height: '25%' },
          action: 'trade'
        },
        {
          id: 'position-board',
          name: '持仓看板',
          position: { x: '60%', y: '50%' },
          size: { width: '20%', height: '25%' },
          action: 'positions'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    switch (obj.action) {
      case 'market':
        this.showMarket();
        break;
      case 'trade':
        this.showTradePanel();
        break;
      case 'positions':
        this.showPositions();
        break;
    }
  }

  /**
   * 显示行情
   */
  async showMarket() {
    if (window.MarketDashboard) {
      window.MarketDashboard.show();
      return;
    }
    window.GameUI.showToast('行情看板组件未加载');
  }

  /**
   * 显示交易面板
   */
  showTradePanel() {
    if (window.TradingTerminal) {
      window.TradingTerminal.show();
    } else {
      window.GameUI.showToast('交易组件未加载');
    }
  }

  /**
   * 显示持仓
   */
  async showPositions() {
    try {
      const res = await fetch('/api/trading/positions', { credentials: 'include' });
      const data = await res.json();
      
      let html = '<div class="positions-list" style="padding: 10px;">';

      if (!data.success || !data.data || data.data.length === 0) {
        html += '<div class="empty-tasks">暂无持仓</div>';
      } else {
        data.data.forEach(p => {
          const pnlClass = (p.unrealizedPnl || 0) >= 0 ? 'positive' : 'negative';
          const dirClass = p.direction === 'SHORT' ? 'short' : 'long';
          const dirText = p.direction === 'SHORT' ? '做空' : '做多';
          html += `
            <div class="position-item" style="background: rgba(255,255,255,0.05); padding: 10px; margin-bottom: 10px; border-radius: 4px; display: flex; justify-content: space-between; align-items: center;">
              <div class="position-info">
                <span class="position-code" style="font-weight: bold; color: #fff; margin-right: 8px;">${p.code}</span>
                <span class="position-direction ${dirClass}" style="font-size: 12px; padding: 2px 6px; border-radius: 2px; background: ${p.direction==='SHORT'?'rgba(239,68,68,0.2)':'rgba(74,222,128,0.2)'}; color: ${p.direction==='SHORT'?'#ef4444':'#4ade80'};">${dirText} ${p.quantity}手</span>
                <div style="font-size: 12px; color: #888; margin-top: 4px;">均价: ${p.avgPrice.toFixed(2)} | 杠杆: ${p.leverage}x</div>
              </div>
              <div class="position-pnl" style="text-align: right;">
                <div class="pnl-value ${pnlClass}" style="color: ${(p.unrealizedPnl||0)>=0?'#4ade80':'#ef4444'}; font-weight: bold;">
                  ${(p.unrealizedPnl || 0) >= 0 ? '+' : ''}${(p.unrealizedPnl || 0).toFixed(2)}
                </div>
              </div>
            </div>
          `;
        });
      }

      html += '</div>';

      window.SidePanel.show({
        title: '📊 我的持仓',
        content: html
      });
    } catch (e) {
      window.GameUI.showToast('获取持仓失败');
    }
  }
}

window.TradingFloorScene = TradingFloorScene;
