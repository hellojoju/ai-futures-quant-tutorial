/**
 * marketDay 生成器
 * 目标：同一用户同一天返回稳定结果，不依赖额外持久化。
 */

const THEME_POOL = [
  { id: 'black-strong', text: '黑色系震荡偏强' },
  { id: 'metals-diverge', text: '有色分化，资金偏防守' },
  { id: 'energy-shock', text: '能源链波动加剧' },
  { id: 'agri-rotation', text: '农产品轮动加快' },
  { id: 'macro-riskoff', text: '宏观偏避险，趋势延续性不足' }
];

const OPPORTUNITY_POOL = [
  { id: 'opp_rb_break', code: 'RB', direction: 'long', reason: '库存去化叠加盘面放量', confidence: 0.72, tags: ['trend', 'volume'] },
  { id: 'opp_i_revert', code: 'I', direction: 'short', reason: '港口库存高位，基差修复预期', confidence: 0.66, tags: ['mean_revert', 'basis'] },
  { id: 'opp_cu_follow', code: 'CU', direction: 'long', reason: '外盘带动，内盘跟涨但节奏滞后', confidence: 0.64, tags: ['follow', 'macro'] },
  { id: 'opp_au_safe', code: 'AU', direction: 'long', reason: '避险需求抬升，回撤买盘明显', confidence: 0.68, tags: ['defensive'] },
  { id: 'opp_jm_weak', code: 'JM', direction: 'short', reason: '情绪反弹但基本面支撑不足', confidence: 0.61, tags: ['fade'] },
  { id: 'opp_al_range', code: 'AL', direction: 'long', reason: '区间下沿有资金承接', confidence: 0.58, tags: ['range'] }
];

const RISK_POOL = [
  { id: 'risk-slippage', title: '流动性分层', description: '临近收盘滑点扩大，市价单风险上升' },
  { id: 'risk-rumor', title: '消息噪音', description: '群聊出现未证实“内部消息”，请先交叉验证' },
  { id: 'risk-whipsaw', title: '假突破频发', description: '高波动时段追单容易被来回洗' },
  { id: 'risk-overtrade', title: '过度交易', description: '高频切换方向会被手续费侵蚀' }
];

const BRIEFING_POOL = [
  { id: 'brief-dealer', source: '盘后简报', bias: 'neutral', content: '资金偏向高流动性品种，短线追单拥挤。' },
  { id: 'brief-forum', source: '论坛热帖', bias: 'noisy', content: '“今天不满仓就错过牛市”，情绪明显升温。' },
  { id: 'brief-research', source: '研究员晨会', bias: 'analytical', content: '建议优先做有基本面锚点的品种。' },
  { id: 'brief-broker', source: '经纪电话', bias: 'sales', content: '推荐提高仓位抓波动，但风控建议较弱。' },
  { id: 'brief-newswire', source: '快讯', bias: 'neutral', content: '宏观数据公布前，盘口可能出现脉冲。' }
];

const GOAL_POOL = [
  { id: 'goal-risk', title: '控制单笔风险', description: '任何单笔亏损不超过总资金 2%。' },
  { id: 'goal-verify', title: '先验证再下单', description: '至少完成两条独立信息交叉验证。' },
  { id: 'goal-discipline', title: '减少冲动交易', description: '非计划信号不出手，全天最多 3 笔。' },
  { id: 'goal-postmortem', title: '完成复盘记录', description: '收盘后记录一次“决策-结果-偏差”。' }
];

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let state = hashString(seedStr) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pickUnique(pool, count, rand) {
  const rest = pool.slice();
  const result = [];
  const n = Math.min(count, rest.length);
  for (let i = 0; i < n; i += 1) {
    const idx = Math.floor(rand() * rest.length);
    result.push(rest[idx]);
    rest.splice(idx, 1);
  }
  return result;
}

function levelByPosition(position) {
  const map = {
    apprentice: 1,
    trader: 2,
    strategist: 3,
    leader: 4,
    partner: 5
  };
  return map[position] || 1;
}

function getDateKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function buildMarketDay({ userId, position = 'apprentice', now = new Date() }) {
  const dateKey = getDateKey(now);
  const lvl = levelByPosition(position);
  const rand = createRng(`${userId}:${dateKey}:marketday:v1`);

  const theme = THEME_POOL[Math.floor(rand() * THEME_POOL.length)];
  const opportunities = pickUnique(OPPORTUNITY_POOL, 2 + Math.floor(rand() * 3), rand)
    .map((item) => ({
      ...item,
      confidence: Number((item.confidence + (lvl - 1) * 0.02).toFixed(2))
    }));
  const risks = pickUnique(RISK_POOL, 1 + Math.floor(rand() * 2), rand);
  const briefings = pickUnique(BRIEFING_POOL, 2 + Math.floor(rand() * 3), rand);
  const midGoals = pickUnique(GOAL_POOL, 1 + Math.floor(rand() * 3), rand);

  return {
    dateKey,
    theme: theme.text,
    opportunities,
    risks,
    briefings,
    midGoals,
    seedVersion: 'v1'
  };
}

module.exports = {
  buildMarketDay,
  getDateKey
};
