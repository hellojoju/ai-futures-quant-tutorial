/**
 * 剧情引擎
 * 根据市场数据生成动态剧情
 */

const STORY_HOOKS = {
  // 任务开场剧情钩子
  taskIntroHooks: [
    {
      condition: (market) => market.change > 2,
      content: '说到这个，今天【{variety}】涨了{change}%，正好可以用这个做例子。\n\n'
    },
    {
      condition: (market) => market.change < -2,
      content: '今天的【{variety}】跌了{change}%，惨不忍睹。\n\n这正好是学习的好机会。\n\n'
    },
    {
      condition: (market) => Math.abs(market.change) <= 0.5,
      content: '今天市场比较平静，【{variety}】只有{change}%的波动。\n\n这种行情最适合打好基础。\n\n'
    },
    {
      condition: () => true, // 默认
      content: '来看看今天的【{variety}】，波动了{change}%。\n\n'
    }
  ],

  // 支线任务触发条件
  sideQuestTriggers: [
    {
      id: 'market-surge',
      check: (markets) => markets.some(m => m.change > 4),
      generate: (markets) => {
        const hot = markets.find(m => m.change > 4);
        return {
          id: 'side-surge-' + Date.now(),
          name: '暴涨之后',
          description: `【${hot.name}】今天暴涨${hot.change.toFixed(1)}%，去分析一下背后的原因。`,
          type: 'side',
          reward: { experience: 30, skillPoints: 1 },
          variety: hot.code
        };
      }
    },
    {
      id: 'market-plunge',
      check: (markets) => markets.some(m => m.change < -4),
      generate: (markets) => {
        const hot = markets.find(m => m.change < -4);
        return {
          id: 'side-plunge-' + Date.now(),
          name: '暴跌求生',
          description: `【${hot.name}】暴跌${Math.abs(hot.change).toFixed(1)}%，这正是检验风控的时候。`,
          type: 'side',
          reward: { experience: 30, skillPoints: 1 },
          variety: hot.code
        };
      }
    },
    {
      id: 'high-volatility',
      check: (markets) => markets.filter(m => Math.abs(m.change) > 2).length >= 3,
      generate: (markets) => {
        const volatile = markets.filter(m => Math.abs(m.change) > 2);
        return {
          id: 'side-volatile-' + Date.now(),
          name: '波动捕捉',
          description: `今天有${volatile.length}个品种波动超过2%，找找其中的规律。`,
          type: 'side',
          reward: { experience: 25, skillPoints: 1 }
        };
      }
    }
  ]
};

/**
 * 根据市场数据生成任务开场剧情
 */
function generateTaskStory(task, marketData) {
  // 选择一个相关品种（波动最大的）
  const relevantVariety = selectRelevantVariety(task, marketData);

  // 找到匹配的剧情钩子
  const hook = STORY_HOOKS.taskIntroHooks.find(h => h.condition(relevantVariety));

  let storyIntro = '';
  if (hook) {
    storyIntro = hook.content
      .replace(/{variety}/g, relevantVariety.name)
      .replace(/{change}/g, Math.abs(relevantVariety.change).toFixed(2));
  }

  return {
    variety: relevantVariety,
    introText: storyIntro,
    marketContext: {
      code: relevantVariety.code,
      name: relevantVariety.name,
      change: relevantVariety.change
    }
  };
}

/**
 * 选择与任务相关的品种
 */
function selectRelevantVariety(task, marketData) {
  // 选择波动最大的品种
  const sorted = [...marketData].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return sorted[0] || marketData[0];
}

/**
 * 检查并生成支线任务
 */
function checkSideQuests(marketData) {
  const sideQuests = [];

  for (const trigger of STORY_HOOKS.sideQuestTriggers) {
    if (trigger.check(marketData)) {
      const quest = trigger.generate(marketData);
      sideQuests.push(quest);
    }
  }

  return sideQuests;
}

/**
 * 生成市场变化摘要
 */
function generateMarketSummary(marketData) {
  const gainers = marketData.filter(m => m.change > 2);
  const losers = marketData.filter(m => m.change < -2);

  const parts = [];

  if (gainers.length > 0) {
    const topGainer = gainers.sort((a, b) => b.change - a.change)[0];
    parts.push(`【${topGainer.name}】领涨${topGainer.change.toFixed(1)}%`);
  }

  if (losers.length > 0) {
    const topLoser = losers.sort((a, b) => a.change - b.change)[0];
    parts.push(`【${topLoser.name}】领跌${Math.abs(topLoser.change).toFixed(1)}%`);
  }

  if (parts.length === 0) {
    parts.push('市场整体平稳，没有太大波动');
  }

  return parts.join('，');
}

/**
 * 生成用户登录时的市场提醒
 */
function generateLoginReminder(marketData, lastLoginDays) {
  const summary = generateMarketSummary(marketData);

  const templates = [
    {
      condition: (days) => days >= 3,
      text: `好几天没来了！这几天${summary}。别懒了，该干活了。`
    },
    {
      condition: (days) => days >= 1,
      text: `昨天没来，${summary}。今天补上！`
    },
    {
      condition: (days) => days < 1,
      text: `回来了？${summary}。继续练吧。`
    }
  ];

  const template = templates.find(t => t.condition(lastLoginDays)) || templates[2];
  return template.text;
}

module.exports = {
  generateTaskStory,
  checkSideQuests,
  generateMarketSummary,
  generateLoginReminder,
  STORY_HOOKS
};