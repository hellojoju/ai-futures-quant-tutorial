const fs = require('fs');
const path = require('path');
const aiNpc = require('./ai-npc');

const pitfallsData = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/pitfalls.json'), 'utf8'));
const npcsData = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/npcs.json'), 'utf8'));
const marketEventsData = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/market-events.json'), 'utf8'));

// Flatten pitfalls from category structure
const allPitfalls = Object.values(pitfallsData).flat();

/**
 * PitfallEngine — 坑位引擎
 * 核心原则：系统不给提示，玩家自己踩坑自己学
 */
class PitfallEngine {
  /**
   * 根据任务上下文筛选可能触发的坑位
   */
  selectPitfalls(quest, user) {
    const questType = quest.type || 'story';
    const difficulty = quest.difficulty || 1;
    const pitfallHistory = user.pitfallHistory || { encountered: [], stats: { total: 0, avoided: 0 } };
    const encounteredIds = new Set(pitfallHistory.encountered.map(e => e.pitfallId));

    return allPitfalls.filter(p => {
      // 匹配任务类型
      if (!p.applicableQuestTypes.includes(questType)) return false;
      // 匹配难度范围
      if (difficulty < p.minDifficulty || difficulty > p.maxDifficulty) return false;
      // 已踩过的坑降低概率（但不完全排除，玩家可能再犯）
      if (encounteredIds.has(p.id)) return Math.random() > 0.3;
      return true;
    });
  }

  /**
   * 随机选择 1-3 个坑位在当前任务中触发
   */
  triggerPitfalls(quest, user) {
    const candidates = this.selectPitfalls(quest, user);
    if (candidates.length === 0) return [];

    const count = Math.min(candidates.length, 1 + Math.floor(Math.random() * 2));
    const triggered = [];
    const used = new Set();

    while (triggered.length < count) {
      const idx = Math.floor(Math.random() * candidates.length);
      if (!used.has(idx)) {
        used.add(idx);
        triggered.push(candidates[idx]);
      }
    }

    return triggered;
  }

  /**
   * 获取 NPC 建议（带认知偏差，AI 生成）
   */
  async getNpcAdvice(npcId, context) {
    return await aiNpc.generateNpcAdvice(npcId, context);
  }

  /**
   * 获取当前可用 NPC 列表
   */
  getAvailableNpcs(userStage) {
    return npcsData.filter(n => {
      const stageOrder = ['apprentice', 'trader', 'strategist', 'partner'];
      const npcIdx = stageOrder.indexOf(n.unlockStage);
      const userIdx = stageOrder.indexOf(userStage);
      return userIdx >= npcIdx;
    });
  }

  /**
   * 更新用户心理状态
   */
  updatePsychologicalState(user, trigger) {
    const state = user.psychologicalState || { state: 'normal', intensity: 0, triggeredBy: '' };
    const newState = this._calculatePsychState(state, trigger);
    return newState;
  }

  /**
   * 更新信任分数
   */
  updateTrustScore(user, npcId, delta) {
    const scores = user.trustScores || {};
    const current = scores[npcId] ?? 0.5;
    scores[npcId] = Math.max(0, Math.min(1, current + delta));
    return scores;
  }

  /**
   * 记录踩坑历史
   */
  recordPitfall(user, pitfallId, questId, avoided) {
    const history = user.pitfallHistory || { encountered: [], stats: { total: 0, avoided: 0 } };
    history.encountered.push({ pitfallId, questId, avoided, timestamp: new Date().toISOString() });
    history.stats.total += 1;
    if (avoided) history.stats.avoided += 1;
    return history;
  }

  /**
   * 随机触发市场事件（黑天鹅）
   */
  rollMarketEvent(userStage) {
    const stageOrder = ['apprentice', 'trader', 'strategist', 'partner'];
    const userIdx = stageOrder.indexOf(userStage);
    const applicable = marketEventsData.filter(e => (e.minDifficulty || 1) <= userIdx + 1);

    for (const event of applicable) {
      if (Math.random() < event.probability) {
        return event;
      }
    }
    return null;
  }

  /**
   * 获取所有坑位（供外部查询用）
   */
  getAllPitfalls() {
    return allPitfalls;
  }

  /**
   * 获取所有市场事件
   */
  getAllMarketEvents() {
    return marketEventsData;
  }

  // ---- private ----

  _generateAdvice(npc, context) {
    const biasMap = {
      pump_and_dump: [
        '这波稳了，内部消息，赶紧满仓干！',
        '我朋友在里面，明天必涨停，错过拍大腿',
        '加大杠杆，这波能翻倍'
      ],
      survivor_bias: [
        '我之前这么干赚了好几把，你放心搞',
        '你看那些赚钱的不都是这么做的吗',
        '别想那么多，干就完了，我朋友就是这么发财的'
      ],
      scam: [
        '交 299 加入VIP群，保证让你回本',
        '我这套系统胜率 95%，前 10 名只要 998',
        '先交保证金，盈利后退还'
      ],
      overcautious: [
        '太危险了，建议空仓观望',
        '我觉得还是别做了，风险太大',
        '稳妥起见，全部买货币基金吧'
      ],
      revenge: [
        '亏了？加大仓位一把翻回来！',
        '别怂，越亏越要上，不然怎么回本',
        '我上次亏了就是这么翻盘的'
      ]
    };

    const advices = biasMap[npc.bias];
    if (advices) {
      return advices[Math.floor(Math.random() * advices.length)];
    }

    // 无偏差 NPC 的通用建议
    const generalAdvice = [
      '注意控制仓位，别太激进',
      '多看少动，等待明确信号',
      '做好止损，控制风险',
      '先了解清楚规则再操作'
    ];
    return generalAdvice[Math.floor(Math.random() * generalAdvice.length)];
  }

  _calculatePsychState(current, trigger) {
    const triggers = {
      big_loss: { state: 'fearful', intensity: Math.min(1, current.intensity + 0.3) },
      consecutive_loss: { state: 'frustrated', intensity: Math.min(1, current.intensity + 0.4) },
      big_win: { state: 'overconfident', intensity: Math.min(1, current.intensity + 0.3) },
      fomo: { state: 'fomo', intensity: Math.min(1, current.intensity + 0.3) },
      revenge: { state: 'revenge', intensity: Math.min(1, current.intensity + 0.5) }
    };

    const effect = triggers[trigger] || { state: 'normal', intensity: current.intensity * 0.8 };
    // 心理状态自然衰减
    effect.intensity = Math.max(0, effect.intensity - 0.1);

    return {
      state: effect.state,
      intensity: Math.round(effect.intensity * 100) / 100,
      triggeredBy: trigger,
      lastUpdated: new Date().toISOString()
    };
  }
}

module.exports = new PitfallEngine();
