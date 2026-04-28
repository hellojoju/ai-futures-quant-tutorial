/**
 * 用户数据 API (Prisma + Session)
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const questsData = require('../../data/quests.json');

function isQuestUnlocked(quest, questProgress = {}) {
  if (!quest?.unlockCondition) return true;
  return Boolean(questProgress[quest.unlockCondition]?.completed);
}

function getAvailableQuestIds(position, questProgress = {}) {
  const quests = questsData[position] || [];
  return quests
    .filter((quest) => {
      if (questProgress[quest.id]?.completed) return false;
      if (questProgress[quest.id]?.status === 'in_progress') return false;
      return isQuestUnlocked(quest, questProgress);
    })
    .map((quest) => quest.id);
}

async function syncAchievements(userId, type, names = []) {
  const normalized = Array.from(new Set(
    (Array.isArray(names) ? names : [])
      .map((name) => String(name || '').trim())
      .filter(Boolean)
  ));

  const existing = await prisma.achievement.findMany({
    where: { userId, type }
  });
  const existingNames = new Set(existing.map((item) => item.name));

  const creates = normalized
    .filter((name) => !existingNames.has(name))
    .map((name) => prisma.achievement.create({
      data: { userId, type, name }
    }));

  const deletes = existing
    .filter((item) => !normalized.includes(item.name))
    .map((item) => prisma.achievement.delete({
      where: { id: item.id }
    }));

  if (creates.length > 0 || deletes.length > 0) {
    await prisma.$transaction([...creates, ...deletes]);
  }
}

async function updateQuestProgressFromPath(userId, dataPath, value) {
  let progress = await prisma.userProgress.findUnique({
    where: { userId }
  });

  if (!progress) {
    progress = await prisma.userProgress.create({
      data: { userId, questProgress: {} }
    });
  }

  const questProgress = { ...(progress.questProgress || {}) };

  if (dataPath === 'tasks.current') {
    const questId = String(value || '').trim();
    if (!questId) return false;

    questProgress[questId] = {
      ...questProgress[questId],
      status: 'in_progress',
      startedAt: questProgress[questId]?.startedAt || new Date().toISOString()
    };
  } else if (dataPath === 'tasks.completed') {
    const completedIds = Array.isArray(value) ? value : [];
    completedIds.forEach((questId) => {
      if (!questId) return;
      questProgress[questId] = {
        ...questProgress[questId],
        status: 'completed',
        completed: true,
        completedAt: questProgress[questId]?.completedAt || new Date().toISOString()
      };
    });
  } else {
    return false;
  }

  await prisma.userProgress.update({
    where: { userId },
    data: { questProgress }
  });

  return true;
}

/**
 * 将 UserSkill 聚合到前端技能分支
 */
function buildSkillMap(userSkills = []) {
  const map = {
    technical: [],
    fundamental: [],
    arbitrage: [],
    ml: []
  };

  for (const skill of userSkills) {
    if (!map[skill.branch]) continue;
    if (skill.unlocked) {
      map[skill.branch].push(skill.skillId);
    }
  }
  return map;
}

/**
 * 聚合用户视图数据（统一状态源）
 */
function formatUserData(user, extra = {}) {
  const questProgress = extra.questProgress || {};
  const completedQuestIds = Object.entries(questProgress)
    .filter(([, value]) => value?.completed === true)
    .map(([questId]) => questId);

  const inProgress = Object.entries(questProgress)
    .filter(([, value]) => value?.status === 'in_progress')
    .sort((a, b) => new Date(b[1]?.startedAt || 0).getTime() - new Date(a[1]?.startedAt || 0).getTime());

  const currentQuest = inProgress.length > 0 ? inProgress[0][0] : null;

  const recentTrades = (extra.trades || []).map((trade) => {
    const type = trade.action === 'OPEN'
      ? (trade.direction === 'LONG' ? 'buy' : 'short')
      : (trade.direction === 'LONG' ? 'sell' : 'cover');

    const status = trade.action === 'OPEN' ? 'open' : 'closed';

    return ({
      id: trade.id,
      type,
      code: trade.code,
      volume: trade.quantity,
      price: trade.price,
      profit: trade.realizedPnl || 0,
      status,
      time: trade.createdAt?.getTime() || Date.now()
    });
  });

  const totalPnl = (extra.trades || []).reduce((sum, trade) => sum + (trade.realizedPnl || 0), 0);

  return {
    id: user.id,
    user: {
      name: user.nickname,
      position: user.position,
      level: user.level,
      experience: user.experience
    },
    resources: {
      virtualMoney: user.money,
      skillPoints: user.skillPoints,
      strategyFragments: [],
      strategyCount: extra.strategyCount || 0,
      totalPnl
    },
    skills: buildSkillMap(extra.userSkills || []),
    tasks: {
      completed: completedQuestIds,
      current: currentQuest,
      available: extra.availableQuestIds || getAvailableQuestIds(user.position, questProgress)
    },
    records: {
      trades: recentTrades,
      tradeCount: recentTrades.length,
      bankruptcies: extra.bankruptcies || 0,
      createdAt: user.createdAt?.getTime(),
      lastLoginAt: user.lastLoginAt?.getTime()
    },
    achievements: {
      titles: (extra.achievements || []).filter(a => a.type === 'title').map(a => a.name),
      badges: (extra.achievements || []).filter(a => a.type !== 'title').map(a => a.name)
    },
    meta: {
      hasPitfallHistory: Boolean(user.pitfallHistory),
      hasTrustScores: Boolean(user.trustScores),
      hasPsychologicalState: Boolean(user.psychologicalState)
    }
  };
}

async function getAggregatedUserData(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });

  if (!user) return null;

  const [progress, trades, strategyCount, userSkills, achievements, bankruptcies] = await Promise.all([
    prisma.userProgress.findUnique({ where: { userId } }),
    prisma.tradeRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50
    }),
    prisma.strategy.count({ where: { userId } }),
    prisma.userSkill.findMany({ where: { userId } }),
    prisma.achievement.findMany({ where: { userId } }),
    prisma.tradeRecord.count({ where: { userId, action: 'LIQUIDATE' } })
  ]);

  return formatUserData(user, {
    questProgress: progress?.questProgress || {},
    availableQuestIds: getAvailableQuestIds(user.position, progress?.questProgress || {}),
    trades,
    strategyCount,
    userSkills,
    achievements,
    bankruptcies
  });
}

/**
 * GET /api/user - 获取当前登录用户数据（未登录返回 401）
 */
router.get('/', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  const user = await getAggregatedUserData(req.session.userId);

  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: '登录状态已失效，请重新登录' });
  }

  // 更新最后登录时间
  const now = Date.now();
  const shouldTouchLastLogin = !req.session.lastLoginTouchAt
    || (now - Number(req.session.lastLoginTouchAt)) > (15 * 60 * 1000);

  if (shouldTouchLastLogin) {
    await prisma.user.update({
      where: { id: req.session.userId },
      data: { lastLoginAt: new Date() }
    });
    req.session.lastLoginTouchAt = now;
  }

  const refreshed = await getAggregatedUserData(req.session.userId);
  res.json({ isNew: false, data: refreshed });
});

/**
 * PUT /api/user - 更新用户数据
 */
router.put('/', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  const { user, resources, skills, tasks, records, achievements } = req.body;

  const updates = {};
  if (user) {
    if (user.position) updates.position = user.position;
    if (user.level !== undefined) updates.level = user.level;
    if (user.experience !== undefined) updates.experience = user.experience;
    if (user.name) updates.nickname = user.name;
  }
  if (resources) {
    if (resources.virtualMoney !== undefined) updates.money = resources.virtualMoney;
    if (resources.skillPoints !== undefined) updates.skillPoints = resources.skillPoints;
  }

  try {
    await prisma.user.update({
      where: { id: req.session.userId },
      data: updates
    });
    const data = await getAggregatedUserData(req.session.userId);
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ error: '更新失败' });
  }
});

/**
 * PATCH /api/user/path - 更新特定路径的数据
 */
router.patch('/path', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  const { path: dataPath, value } = req.body;

  try {
    const updates = {};
    const parts = dataPath.split('.');
    let handled = false;

    // user.position → updates.position
    if (parts[0] === 'user' && ['position', 'level', 'experience', 'name'].includes(parts[1])) {
      const fieldMap = { name: 'nickname' };
      updates[fieldMap[parts[1]] || parts[1]] = value;
      handled = true;
    }
    // resources.virtualMoney → updates.money
    else if (parts[0] === 'resources' && ['virtualMoney', 'skillPoints'].includes(parts[1])) {
      const fieldMap = { virtualMoney: 'money' };
      updates[fieldMap[parts[1]] || parts[1]] = value;
      handled = true;
    } else if (dataPath === 'achievements.titles') {
      await syncAchievements(req.session.userId, 'title', value);
      handled = true;
    } else if (dataPath === 'achievements.badges') {
      await syncAchievements(req.session.userId, 'badge', value);
      handled = true;
    } else if (dataPath === 'tasks.current' || dataPath === 'tasks.completed') {
      handled = await updateQuestProgressFromPath(req.session.userId, dataPath, value);
    }

    if (Object.keys(updates).length > 0) {
      await prisma.user.update({
        where: { id: req.session.userId },
        data: updates
      });
    }

    if (!handled && Object.keys(updates).length === 0) {
      return res.status(400).json({ error: `不支持更新路径: ${dataPath}` });
    }

    const data = await getAggregatedUserData(req.session.userId);
    return res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ error: '更新失败' });
  }
});

/**
 * POST /api/user/record - 追加记录
 */
router.post('/record', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  const data = await getAggregatedUserData(req.session.userId);
  res.json({ success: true, data });
});

/**
 * POST /api/user/bankruptcy - 破产重置
 */
router.post('/bankruptcy', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  const { reliefAmount = 5000 } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: req.session.userId }
  });

  const expPenalty = {
    apprentice: 0,
    trader: 0,
    strategist: 50,
    leader: 100,
    partner: 150
  }[user.position] || 0;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      money: reliefAmount,
      experience: Math.max(0, user.experience - expPenalty)
    }
  });

  const data = await getAggregatedUserData(req.session.userId);
  res.json({ success: true, data });
});

module.exports = router;
