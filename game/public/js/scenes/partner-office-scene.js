/**
 * 合伙人办公室场景
 * 成就展示、策略传承
 */
class PartnerOfficeScene extends BaseScene {
  constructor() {
    super({
      name: 'partner-office',
      displayName: '合伙人办公室',
      icon: '🏆',
      backgroundImage: '/assets/scenes/scene_partner_office.png',
      unlocked: true,
      unlockCondition: '晋升为合伙人后解锁',
      objects: [
        {
          id: 'achievement-wall',
          name: '成就墙',
          position: { x: '10%', y: '15%' },
          size: { width: '25%', height: '40%' },
          action: 'achievements'
        },
        {
          id: 'master-desk',
          name: '老板桌',
          position: { x: '35%', y: '40%' },
          size: { width: '30%', height: '25%' },
          action: 'overview'
        },
        {
          id: 'city-view',
          name: '城市景观',
          position: { x: '70%', y: '20%' },
          size: { width: '25%', height: '40%' },
          action: 'view'
        }
      ]
    });
  }

  /**
   * 物件点击处理
   */
  onObjectClick(obj) {
    switch (obj.action) {
      case 'achievements':
        this.showAchievements();
        break;
      case 'overview':
        this.showOverview();
        break;
      case 'view':
        this.showCityView();
        break;
    }
  }

  /**
   * 显示成就
   */
  showAchievements() {
    const state = window.GameState.get();
    const titles = state.achievements?.titles || ['新人学徒'];

    let html = '<div class="achievement-list">';
    html += '<h4 style="color: #00ffff; margin-bottom: 16px;">已获得称号</h4>';

    titles.forEach(title => {
      html += `
        <div class="achievement-item" style="padding: 12px; background: rgba(255, 255, 255, 0.05); border-radius: 8px; margin-bottom: 8px;">
          <span style="color: #ffd700;">🏆</span> ${title}
        </div>
      `;
    });

    html += '</div>';

    window.SidePanel.show({
      title: '🏆 成就墙',
      content: html
    });
  }

  /**
   * 显示总览
   */
  showOverview() {
    const state = window.GameState.get();
    const exp = state.user?.experience || 0;
    const money = state.resources?.virtualMoney || 0;
    const position = state.user?.position || 'apprentice';

    const positionNames = {
      'apprentice': '学徒',
      'trader': '交易员',
      'strategist': '策略师',
      'team_leader': '团队负责人',
      'partner': '合伙人'
    };

    const html = `
      <div class="overview-panel">
        <div class="overview-item" style="margin-bottom: 16px;">
          <div style="color: #64748b; font-size: 12px;">当前职位</div>
          <div style="color: #00ffff; font-size: 20px; font-weight: 700;">${positionNames[position] || position}</div>
        </div>
        <div class="overview-item" style="margin-bottom: 16px;">
          <div style="color: #64748b; font-size: 12px;">经验值</div>
          <div style="color: #fff; font-size: 18px;">${exp}</div>
        </div>
        <div class="overview-item">
          <div style="color: #64748b; font-size: 12px;">虚拟资金</div>
          <div style="color: #ffd700; font-size: 18px;">${money.toLocaleString()}</div>
        </div>
      </div>
    `;

    window.SidePanel.show({
      title: '📊 个人总览',
      content: html
    });
  }

  /**
   * 显示城市景观
   */
  async showCityView() {
    await window.GameUI.showDialog({
      avatar: '🌃',
      content: '从落地窗俯瞰整个城市...\n\n十年前我也只是一个刚入行的学徒。\n\n现在，这一切都是你的了。\n\n继续加油，未来可期。',
      buttons: [{ text: '致敬', value: 'ok' }]
    });
  }
}

window.PartnerOfficeScene = PartnerOfficeScene;