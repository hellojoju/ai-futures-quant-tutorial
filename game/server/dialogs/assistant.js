/**
 * AI助手响应模块
 * 接入 DeepSeek API，降级使用模板响应
 */

const assistantResponses = {
  // 功能说明
  capabilities: [
    '我可以帮你：\n\n1. 📝 写策略代码 - 描述你的想法，我来生成Python代码\n2. 📊 分析数据 - 解释技术指标、分析走势\n3. 📰 查资讯 - 搜索品种相关新闻\n4. ✅ 验证策略 - 检查代码逻辑\n5. 📈 打分评估 - 计算收益率、夏普比率等',
  ],

  // 代码生成模板（降级用）
  codeGeneration: {
    maStrategy: `
# 均线突破策略
def ma_breakout(data, short_window=5, long_window=20):
    """
    简单均线突破策略
    参数：
        data: 价格数据
        short_window: 短期均线周期
        long_window: 长期均线周期
    """
    data['short_ma'] = data['close'].rolling(short_window).mean()
    data['long_ma'] = data['close'].rolling(long_window).mean()

    # 生成信号
    data['signal'] = 0
    data.loc[data['short_ma'] > data['long_ma'], 'signal'] = 1  # 买入
    data.loc[data['short_ma'] < data['long_ma'], 'signal'] = -1  # 卖出

    return data
`,
    bollingerStrategy: `
# 布林带策略
def bollinger_strategy(data, window=20, num_std=2):
    """
    布林带策略
    """
    data['ma'] = data['close'].rolling(window).mean()
    data['std'] = data['close'].rolling(window).std()
    data['upper'] = data['ma'] + num_std * data['std']
    data['lower'] = data['ma'] - num_std * data['std']

    # 生成信号
    data['signal'] = 0
    data.loc[data['close'] < data['lower'], 'signal'] = 1  # 突破下轨买入
    data.loc[data['close'] > data['upper'], 'signal'] = -1  # 突破上轨卖出

    return data
`
  },

  // 指标解释（降级用）
  indicatorExplain: {
    ma: '均线(MA)是最基础的技术指标。\n\n它计算一定周期内的平均价格，用来判断趋势方向。\n\n短期均线在上 = 上涨趋势\n短期均线在下 = 下跌趋势\n均线交叉 = 可能的趋势反转信号',
    macd: 'MACD(异同移动平均线)用来判断趋势和动能。\n\n组成：\n- DIF线：快线\n- DEA线：慢线\n- 柱状图：DIF-DEA\n\n用法：\n- DIF上穿DEA = 金叉，买入信号\n- DIF下穿DEA = 死叉，卖出信号',
    bollinger: '布林带由三条线组成。\n\n中轨 = N日均线\n上轨 = 中轨 + 2倍标准差\n下轨 = 中轨 - 2倍标准差\n\n用法：\n- 价格触及上轨 = 可能超买\n- 价格触及下轨 = 可能超卖\n- 带宽收窄 = 可能有大行情'
  },

  // 错误提示
  errors: {
    invalidRequest: '抱歉，我不太理解你的需求。\n\n可以更具体地描述一下吗？比如："帮我写一个均线策略"',
    noCode: '要写代码的话，先告诉我你想做什么类型的策略。\n\n比如：均线突破、布林带、RSI等',
    featureNotReady: '这个高级功能目前需要接入本地量化投研框架才能使用。你可以尝试自己编写简单的 Python 策略。'
  },

  // 默认响应
  defaultResponses: [
    '好的，有什么具体问题吗？',
    '继续说，我在听。',
    '这个问题挺有意思，但需要更多细节。',
    '你想了解哪方面的内容？'
  ]
};

// 系统提示词
const SYSTEM_PROMPT = `你是量化交易助手，帮助用户学习期货量化交易。

你的能力：
1. 编写 Python 策略代码（均线、布林带、RSI、MACD等常见策略）
2. 解释技术指标含义
3. 分析交易策略逻辑
4. 提供量化交易学习建议

回答要求：
- 代码用 Python，简洁易懂
- 解释要通俗易懂，适合新手
- 如果用户问策略代码，给出完整可运行的函数
- 保持专业但友好的语气

用户是量化交易新手，正在通过游戏学习期货量化交易。`;

/**
 * 调用 DeepSeek API
 */
async function callDeepSeekAPI(userInput, context = null) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

  if (!apiKey || apiKey === 'your-deepseek-api-key-here') {
    console.log('[AI助手] 未配置 API Key，使用模板响应');
    return null;
  }

  try {
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT }
    ];

    if (context) {
      messages.push({ role: 'system', content: `当前上下文：${JSON.stringify(context)}` });
    }

    messages.push({ role: 'user', content: userInput });

    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: messages,
        max_tokens: 2000,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      console.error('[AI助手] API 调用失败:', response.status, response.statusText);
      return null;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (content) {
      console.log('[AI助手] API 调用成功');
      return content;
    }

    return null;
  } catch (error) {
    console.error('[AI助手] API 调用异常:', error.message);
    return null;
  }
}

/**
 * 模板响应生成（降级方案）
 */
function generateTemplateResponse(userInput) {
  const input = userInput.toLowerCase();

  // 功能询问
  if (input.includes('你能') || input.includes('功能') || input.includes('帮你')) {
    return {
      content: assistantResponses.capabilities[0]
    };
  }

  // 代码请求
  if (input.includes('写代码') || input.includes('生成') || input.includes('策略')) {
    if (input.includes('均线') || input.includes('ma')) {
      return {
        content: '好的，这是一个简单的均线突破策略代码：\n\n```python\n' + assistantResponses.codeGeneration.maStrategy + '\n```',
        hasCode: true
      };
    }
    if (input.includes('布林') || input.includes('bollinger')) {
      return {
        content: '这是布林带策略代码：\n\n```python\n' + assistantResponses.codeGeneration.bollingerStrategy + '\n```',
        hasCode: true
      };
    }
    return {
      content: assistantResponses.errors.noCode
    };
  }

  // 指标解释
  if (input.includes('什么是') || input.includes('解释') || input.includes('什么意思')) {
    if (input.includes('均线') || input.includes('ma')) {
      return { content: assistantResponses.indicatorExplain.ma };
    }
    if (input.includes('macd')) {
      return { content: assistantResponses.indicatorExplain.macd };
    }
    if (input.includes('布林')) {
      return { content: assistantResponses.indicatorExplain.bollinger };
    }
  }

  // 默认响应
  const defaults = assistantResponses.defaultResponses;
  return {
    content: defaults[Math.floor(Math.random() * defaults.length)]
  };
}

/**
 * 生成响应（优先 API，降级模板）
 */
async function generateResponse(userInput, context = null) {
  // 尝试调用 API
  const apiResponse = await callDeepSeekAPI(userInput, context);

  if (apiResponse) {
    return {
      content: apiResponse,
      source: 'api'
    };
  }

  // 降级到模板
  console.log('[AI助手] 使用模板响应');
  return {
    ...generateTemplateResponse(userInput),
    source: 'template'
  };
}

module.exports = {
  assistantResponses,
  generateResponse,
  callDeepSeekAPI
};