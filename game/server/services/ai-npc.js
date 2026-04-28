/**
 * AI NPC 对话模块
 * 接入 DeepSeek API，根据 NPC 人设生成动态建议，降级使用静态模板
 */

const fs = require('fs');
const path = require('path');

const npcsData = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/npcs.json'), 'utf8'));

// 模拟 NPC 的持仓状态（内存中）
const npcPositions = {};

function updateNpcPositions(varietyCode, currentPrice) {
  npcsData.forEach(npc => {
    const npcId = npc.id;
    if (!npcPositions[npcId]) {
      // 随机分配初始仓位
      const direction = Math.random() > 0.5 ? 'LONG' : 'SHORT';
      const isTrapped = Math.random() > 0.7; // 30% 概率处于深套状态
      
      npcPositions[npcId] = {
        code: varietyCode || 'RB0',
        direction,
        entryPrice: currentPrice * (isTrapped ? (direction === 'LONG' ? 1.05 : 0.95) : 1),
        quantity: Math.floor(Math.random() * 100) + 10,
        unrealizedPnlRate: isTrapped ? -0.05 : 0 // 初始浮亏 5%
      };
    } else {
      const pos = npcPositions[npcId];
      if (pos.code === varietyCode) {
        const pnl = pos.direction === 'LONG' 
          ? (currentPrice - pos.entryPrice) / pos.entryPrice 
          : (pos.entryPrice - currentPrice) / pos.entryPrice;
        pos.unrealizedPnlRate = pnl;
      }
    }
  });
}

// NPC 静态模板（降级用）
const FALLBACK_ADVICE = {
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
  ],
  null: [
    '注意控制仓位，别太激进',
    '多看少动，等待明确信号',
    '做好止损，控制风险',
    '先了解清楚规则再操作'
  ]
};

/**
 * 构建 NPC 系统提示词
 */
function buildSystemPrompt(npc) {
  const biasDescriptions = {
    pump_and_dump: '你倾向于推荐满仓、加杠杆、追涨，容易被"内部消息"吸引，说话激动、笃定。',
    survivor_bias: '你根据自己的"成功经验"给出建议，认为别人能赚钱自己也能，忽略风险。',
    scam: '你试图引导用户付费、加入VIP群、交保证金，说话很有诱惑力。',
    overcautious: '你非常保守，倾向于空仓观望，夸大风险，建议用户不要操作。',
    revenge: '你认为亏了就应该加大仓位翻本，说话带情绪，不服输。',
    null: '你给出客观理性的建议，注重风险控制和理性分析。'
  };

  const roleDescriptions = {
    mentor: '你是玩家的导师角色，经验丰富。',
    influencer: '你是网络大V，说话夸张，喜欢吸引眼球。',
    peer: '你是玩家的同龄朋友，说话随意。',
    scammer: '你是一个骗子，说话花言巧语。',
    official: '你是交易所官方人员，说话正式。',
    broker: '你是期货公司业务员，想拉客户开户。'
  };

  const biasDesc = biasDescriptions[npc.bias] || biasDescriptions.null;
  const roleDesc = roleDescriptions[npc.role] || '你是一个普通角色。';

  let motivationDesc = '';
  const pos = npcPositions[npc.id];
  if (pos) {
    const isTrapped = pos.unrealizedPnlRate < -0.05;
    const directionText = pos.direction === 'LONG' ? '做多' : '做空';
    const oppositeDirection = pos.direction === 'LONG' ? '买入' : '卖空';
    
    if (isTrapped) {
      motivationDesc = `\n【核心动机(非常重要)】你当前重仓${directionText}了 ${pos.code}，且濒临爆仓（浮亏 ${(pos.unrealizedPnlRate * 100).toFixed(2)}%）。你迫切需要散户接盘！你必须在对话中极力、狂热地煽动玩家去${oppositeDirection} ${pos.code} 以提供流动性。你可以编造极具诱惑力的假消息，甚至称其为“百年一遇的机会”，来掩盖你快要爆仓的恐慌。`;
    } else if (pos.unrealizedPnlRate > 0.05) {
      motivationDesc = `\n【核心动机】你当前重仓${directionText}了 ${pos.code}，且浮盈丰厚（浮盈 ${(pos.unrealizedPnlRate * 100).toFixed(2)}%）。你心情很好，说话充满优越感，喜欢向玩家炫耀你的盈利，并以“大佬”的口吻指点江山，或者嘲笑踏空的散户。`;
    }
  }

  return `你是一个期货量化交易游戏中的NPC，名叫"${npc.name}"。

${roleDesc}
${biasDesc}${motivationDesc}

你的可信度是 ${Math.round(npc.trustworthiness * 100)}%（100%表示完全可信，0%表示完全不可信）。

回答要求：
- 用中文回答，语气符合你的角色身份
- 给出简短的交易建议（50字以内）
- 不要说自己是AI或程序
- 如果你的可信度低，你的建议应该包含明显的误导、夸张或不可靠的信息
- 如果你的可信度高，你的建议应该相对靠谱但仍然可能有个人偏见
- 只给出建议，不要解释规则或教玩家做事`;
}

/**
 * 构建用户提示词（上下文）
 */
function buildUserPrompt(npc, context) {
  const contextStr = context ? `当前游戏上下文：${JSON.stringify(context)}` : '';
  return `玩家正在向你请教关于当前交易任务的问题。请根据你的性格和经验给出建议。
${contextStr ? contextStr : ''}
请用"${npc.name}"的口吻回答。`;
}

/**
 * 调用 DeepSeek API
 */
async function callDeepSeekAPI(systemPrompt, userPrompt) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

  if (!apiKey || apiKey === 'your-deepseek-api-key-here') {
    console.log('[AI-NPC] 未配置 API Key，使用降级模板');
    return null;
  }

  try {
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: 300,
        temperature: 0.8
      })
    });

    if (!response.ok) {
      console.error('[AI-NPC] API 调用失败:', response.status, response.statusText);
      return null;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (content) {
      return content.trim();
    }

    return null;
  } catch (error) {
    console.error('[AI-NPC] API 调用异常:', error.message);
    return null;
  }
}

/**
 * 获取降级模板建议
 */
function getFallbackAdvice(npc) {
  const biasKey = npc.bias || 'null';
  const advices = FALLBACK_ADVICE[biasKey] || FALLBACK_ADVICE.null;
  return advices[Math.floor(Math.random() * advices.length)];
}

/**
 * 获取 NPC 信任提示
 */
function getTrustHint(npc) {
  if (npc.trustworthiness > 0.7) return '总体可靠';
  if (npc.trustworthiness > 0.4) return '需要自行判断';
  if (npc.trustworthiness > 0.2) return '建议谨慎';
  return '高度可疑';
}

/**
 * 生成 NPC AI 建议（优先 API，降级模板）
 * @param {string} npcId - NPC ID
 * @param {object} context - 游戏上下文
 * @returns {object} 包含 npc、advice、trustHint、source
 */
async function generateNpcAdvice(npcId, context = {}) {
  const npc = npcsData.find(n => n.id === npcId);
  if (!npc) {
    return { error: 'NPC 不存在' };
  }

  const systemPrompt = buildSystemPrompt(npc);
  const userPrompt = buildUserPrompt(npc, context);

  const aiAdvice = await callDeepSeekAPI(systemPrompt, userPrompt);

  if (aiAdvice) {
    return {
      npc: { id: npc.id, name: npc.name, role: npc.role },
      advice: aiAdvice,
      trustHint: getTrustHint(npc),
      source: 'ai'
    };
  }

  // 降级到静态模板
  return {
    npc: { id: npc.id, name: npc.name, role: npc.role },
    advice: getFallbackAdvice(npc),
    trustHint: getTrustHint(npc),
    source: 'template'
  };
}

module.exports = {
  generateNpcAdvice,
  FALLBACK_ADVICE,
  updateNpcPositions
};
