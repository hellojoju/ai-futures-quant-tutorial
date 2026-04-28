const express = require('express');
const prisma = require('../utils/prisma');

const router = express.Router();

/**
 * 经验榜 - 所有用户可见
 */
router.get('/experience', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        nickname: true,
        position: true,
        level: true,
        experience: true
      },
      orderBy: { experience: 'desc' },
      take: 100
    });

    const list = users.map((u, i) => ({ rank: i + 1, ...u }));

    res.json({
      success: true,
      data: list,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取经验榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

/**
 * 收益榜 - 交易员及以上可见
 */
router.get('/returns', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        position: { in: ['trader', 'strategist', 'team_leader', 'partner'] }
      },
      select: {
        id: true,
        nickname: true,
        position: true,
        trades: { select: { pnl: true } }
      }
    });

    const list = users.map(u => {
      const totalPnl = u.trades.reduce((sum, t) => sum + (t.pnl || 0), 0);
      const initialCapital = 10000;
      const returns = ((totalPnl / initialCapital) * 100).toFixed(2);

      return {
        id: u.id,
        nickname: u.nickname,
        position: u.position,
        totalPnl,
        returns: parseFloat(returns)
      };
    });

    list.sort((a, b) => b.returns - a.returns);

    const result = list.slice(0, 100).map((u, i) => ({ rank: i + 1, ...u }));

    res.json({
      success: true,
      data: result,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取收益榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

/**
 * 夏普榜 - 策略师及以上可见
 */
router.get('/sharpe', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        position: { in: ['strategist', 'team_leader', 'partner'] }
      },
      select: {
        id: true,
        nickname: true,
        position: true,
        strategies: { select: { sharpe: true, returns: true } }
      }
    });

    const list = users.map(u => {
      const strategies = u.strategies.filter(s => s.sharpe > 0);
      const avgSharpe = strategies.length > 0
        ? strategies.reduce((sum, s) => sum + s.sharpe, 0) / strategies.length
        : 0;

      return {
        id: u.id,
        nickname: u.nickname,
        position: u.position,
        strategyCount: strategies.length,
        avgSharpe: parseFloat(avgSharpe.toFixed(2))
      };
    });

    list.sort((a, b) => b.avgSharpe - a.avgSharpe);

    const result = list.slice(0, 100).map((u, i) => ({ rank: i + 1, ...u }));

    res.json({
      success: true,
      data: result,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取夏普榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

module.exports = router;
