/**
 * 策略 API
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');

// 预设策略模板
const STRATEGY_TEMPLATES = {
  ma_breakout: {
    name: '均线突破策略',
    description: '短期均线上穿长期均线买入，下穿卖出',
    code: `# 均线突破策略
def ma_breakout(data, short_window=5, long_window=20):
    """
    均线突破策略
    短期均线上穿长期均线 -> 买入信号
    短期均线下穿长期均线 -> 卖出信号
    """
    data['short_ma'] = data['close'].rolling(short_window).mean()
    data['long_ma'] = data['close'].rolling(long_window).mean()

    # 生成信号
    data['signal'] = 0
    data.loc[data['short_ma'] > data['long_ma'], 'signal'] = 1
    data.loc[data['short_ma'] < data['long_ma'], 'signal'] = -1

    return data

# 回测参数
params = {
    'short_window': 5,
    'long_window': 20
}
`
  },
  bollinger: {
    name: '布林带策略',
    description: '价格触及下轨买入，触及上轨卖出',
    code: `# 布林带策略
def bollinger_strategy(data, window=20, num_std=2):
    """
    布林带策略
    价格跌破下轨 -> 买入信号
    价格突破上轨 -> 卖出信号
    """
    data['ma'] = data['close'].rolling(window).mean()
    data['std'] = data['close'].rolling(window).std()
    data['upper'] = data['ma'] + num_std * data['std']
    data['lower'] = data['ma'] - num_std * data['std']

    # 生成信号
    data['signal'] = 0
    data.loc[data['close'] < data['lower'], 'signal'] = 1
    data.loc[data['close'] > data['upper'], 'signal'] = -1

    return data

# 回测参数
params = {
    'window': 20,
    'num_std': 2
}
`
  },
  rsi: {
    name: 'RSI策略',
    description: 'RSI超卖买入，超买卖出',
    code: `# RSI策略
def rsi_strategy(data, period=14, oversold=30, overbought=70):
    """
    RSI策略
    RSI < oversold -> 超卖 -> 买入信号
    RSI > overbought -> 超买 -> 卖出信号
    """
    delta = data['close'].diff()
    gain = delta.where(delta > 0, 0).rolling(period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(period).mean()

    rs = gain / loss
    data['rsi'] = 100 - (100 / (1 + rs))

    # 生成信号
    data['signal'] = 0
    data.loc[data['rsi'] < oversold, 'signal'] = 1
    data.loc[data['rsi'] > overbought, 'signal'] = -1

    return data

# 回测参数
params = {
    'period': 14,
    'oversold': 30,
    'overbought': 70
}
`
  }
};

/**
 * GET /api/strategies/templates - 获取策略模板
 */
router.get('/templates', (req, res) => {
  res.json({
    success: true,
    data: STRATEGY_TEMPLATES
  });
});

function getSessionUserId(req) {
  return req.session?.userId;
}

/**
 * GET /api/strategies - 获取用户策略列表
 */
router.get('/', async (req, res) => {
  const userId = getSessionUserId(req);
  if (!userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  try {
    const strategies = await prisma.strategy.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' }
    });
    res.json({ success: true, data: strategies });
  } catch (error) {
    console.error('获取策略列表失败:', error);
    res.status(500).json({ error: '获取策略列表失败' });
  }
});

/**
 * POST /api/strategies - 保存策略
 */
router.post('/', async (req, res) => {
  const { name, code, description, template } = req.body;
  const userId = getSessionUserId(req);

  if (!userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  if (!name || !code) {
    return res.status(400).json({ error: '策略名称和代码不能为空' });
  }

  try {
    const strategy = await prisma.strategy.create({
      data: {
        userId,
        name,
        code,
        template: template || null,
        returns: 0,
        sharpe: 0
      }
    });

    res.json({
      success: true,
      data: {
        ...strategy,
        description: description || ''
      }
    });
  } catch (error) {
    console.error('保存策略失败:', error);
    res.status(500).json({ error: '保存策略失败' });
  }
});

/**
 * PUT /api/strategies/:id - 更新策略
 */
router.put('/:id', async (req, res) => {
  const { name, code, description, template, returns, sharpe } = req.body;
  const strategyId = req.params.id;
  const userId = getSessionUserId(req);

  if (!userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  try {
    const existing = await prisma.strategy.findFirst({
      where: { id: strategyId, userId }
    });
    if (!existing) {
      return res.status(404).json({ error: '策略不存在' });
    }

    const updated = await prisma.strategy.update({
      where: { id: strategyId },
      data: {
        name: name ?? existing.name,
        code: code ?? existing.code,
        template: template ?? existing.template,
        returns: Number.isFinite(Number(returns)) ? Number(returns) : existing.returns,
        sharpe: Number.isFinite(Number(sharpe)) ? Number(sharpe) : existing.sharpe
      }
    });

    res.json({
      success: true,
      data: {
        ...updated,
        description: description || ''
      }
    });
  } catch (error) {
    console.error('更新策略失败:', error);
    res.status(500).json({ error: '更新策略失败' });
  }
});

/**
 * DELETE /api/strategies/:id - 删除策略
 */
router.delete('/:id', async (req, res) => {
  const strategyId = req.params.id;
  const userId = getSessionUserId(req);

  if (!userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  try {
    const existing = await prisma.strategy.findFirst({
      where: { id: strategyId, userId }
    });
    if (!existing) {
      return res.status(404).json({ error: '策略不存在' });
    }

    await prisma.strategy.delete({
      where: { id: strategyId }
    });

    res.json({ success: true });
  } catch (error) {
    console.error('删除策略失败:', error);
    res.status(500).json({ error: '删除策略失败' });
  }
});

module.exports = router;
