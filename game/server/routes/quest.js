const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const pitfallEngine = require('../services/pitfall-engine');
const storyEngine = require('../utils/storyEngine');

// 获取所有任务
router.get('/', async (req, res) => {
  try {
    const questsData = require('../../data/quests.json');
    const userId = req.session?.userId;

    let userProgress = {};
    if (userId) {
      const progress = await prisma.userProgress.findUnique({
        where: { userId }
      });
      if (progress) {
        userProgress = progress.questProgress || {};
      }
    }

    // 为每个任务添加完成状态
    const result = {};
    for (const [stage, quests] of Object.entries(questsData)) {
      result[stage] = quests.map(quest => {
        const unlocked = checkUnlocked(quest, userProgress);
        const status = userProgress[quest.id]?.status || (unlocked ? 'unlocked' : 'locked');
        return {
          ...quest,
          status,
          completedAt: userProgress[quest.id]?.completedAt,
          score: userProgress[quest.id]?.score
        };
      });
    }

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('获取任务失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ========== 坑位系统 API（必须在 /:questId 路由之前定义） ==========

// 获取可用 NPC 列表
router.get('/npcs', async (req, res) => {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ success: false, error: '用户不存在' });
    }

    const npcs = pitfallEngine.getAvailableNpcs(user.position || 'apprentice');
    const trustScores = user.trustScores || {};

    res.json({
      success: true,
      data: npcs.map(npc => ({
        ...npc,
        trustScore: trustScores[npc.id] ?? null
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取 NPC 建议
router.get('/npc/:npcId', async (req, res) => {
  try {
    const { npcId } = req.params;
    const userId = req.session?.userId;

    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const context = {
      position: user?.position || 'apprentice',
      experience: user?.experience || 0,
      money: user?.money || 0,
      psychologicalState: user?.psychologicalState || { state: 'normal', intensity: 0 }
    };

    const result = await pitfallEngine.getNpcAdvice(npcId, context);
    if (result.error) {
      return res.status(404).json({ success: false, error: result.error });
    }

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 任务交互（坑位触发）
router.post('/:questId/interact', async (req, res) => {
  try {
    const { questId } = req.params;
    const { action, data } = req.body;
    const userId = req.session?.userId;

    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const questsData = require('../../data/quests.json');
    let quest = null;
    for (const quests of Object.values(questsData)) {
      const found = quests.find(q => q.id === questId);
      if (found) { quest = found; break; }
    }

    if (!quest) {
      return res.status(404).json({ success: false, error: '任务不存在' });
    }

    const [user, progress] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userProgress.findUnique({ where: { userId } })
    ]);

    if (!progress) {
      return res.status(400).json({ success: false, error: '未开始任务' });
    }

    const questProgress = progress.questProgress || {};
    const current = questProgress[questId];
    if (!current) {
      return res.status(400).json({ success: false, error: '未开始任务' });
    }

    // 优先使用 runtime，兼容旧字段
    const runtime = current.runtime || {
      activePitfalls: current.activePitfalls || [],
      marketEvent: current.activeMarketEvent ? { id: current.activeMarketEvent } : null,
      interactions: [],
      pitfallOutcomes: [],
      loggedPitfalls: []
    };

    const allPitfalls = pitfallEngine.getAllPitfalls();
    const activePitfalls = runtime.activePitfalls
      .map((id) => allPitfalls.find((p) => p.id === id))
      .filter(Boolean);

    // 评估玩家行为是否触发特定坑位
    const pitfallResults = [];
    let updatedPitfallHistory = user.pitfallHistory || { encountered: [], stats: { total: 0, avoided: 0 } };

    for (const pitfall of activePitfalls) {
      const avoided = evaluatePitfallAvoidance(pitfall, action, data);
      const alreadyLogged = (runtime.loggedPitfalls || []).includes(pitfall.id);
      if (!alreadyLogged) {
        updatedPitfallHistory = pitfallEngine.recordPitfall(
          { pitfallHistory: updatedPitfallHistory },
          pitfall.id,
          questId,
          avoided
        );
        runtime.loggedPitfalls = [...(runtime.loggedPitfalls || []), pitfall.id];
      }

      runtime.pitfallOutcomes = [
        ...(runtime.pitfallOutcomes || []).filter((o) => o.pitfallId !== pitfall.id),
        {
          pitfallId: pitfall.id,
          avoided,
          action: action || 'interact',
          timestamp: new Date().toISOString()
        }
      ];

      pitfallResults.push({
        pitfallId: pitfall.id,
        name: pitfall.name,
        avoided,
        consequence: avoided ? null : pitfall.consequence,
        learningPoint: pitfall.learningPoint
      });
    }

    runtime.interactions = [
      ...(runtime.interactions || []),
      {
        action: action || 'interact',
        data: data || {},
        timestamp: new Date().toISOString()
      }
    ];

    // 市场事件（来自 runtime，不重抽）
    let marketEventResult = null;
    if (runtime.marketEvent?.id) {
      const event = pitfallEngine.getAllMarketEvents().find((e) => e.id === runtime.marketEvent.id);
      if (event) {
        marketEventResult = {
          id: event.id,
          name: event.name,
          description: event.description,
          effect: event.effect
        };
      }
    } else if (current.activeMarketEvent) {
      const event = pitfallEngine.getAllMarketEvents().find((e) => e.id === current.activeMarketEvent);
      if (event) {
        marketEventResult = {
          id: event.id,
          name: event.name,
          description: event.description,
          effect: event.effect
        };
      }
    }

    questProgress[questId] = {
      ...current,
      runtime
    };

    await prisma.$transaction([
      prisma.userProgress.update({
        where: { userId },
        data: { questProgress }
      }),
      prisma.user.update({
        where: { id: userId },
        data: { pitfallHistory: updatedPitfallHistory }
      })
    ]);

    res.json({
      success: true,
      data: {
        pitfalls: pitfallResults,
        marketEvent: marketEventResult,
        hasPitfall: pitfallResults.length > 0 || !!marketEventResult
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取玩家踩坑统计
router.get('/pitfalls/stats', async (req, res) => {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ success: false, error: '用户不存在' });
    }

    res.json({
      success: true,
      data: {
        pitfallHistory: user.pitfallHistory || { encountered: [], stats: { total: 0, avoided: 0 } },
        psychologicalState: user.psychologicalState || { state: 'normal', intensity: 0 },
        trustScores: user.trustScores || {}
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/side-quests/list', async (req, res) => {
  try {
    const varieties = [
      { code: 'RB', name: '螺纹钢', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
      { code: 'I', name: '铁矿石', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
      { code: 'HC', name: '热卷', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
      { code: 'J', name: '焦炭', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
      { code: 'JM', name: '焦煤', exchange: 'DCE', change: (Math.random() - 0.5) * 10 },
      { code: 'CU', name: '铜', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
      { code: 'AL', name: '铝', exchange: 'SHFE', change: (Math.random() - 0.5) * 10 },
      { code: 'AU', name: '黄金', exchange: 'SHFE', change: (Math.random() - 0.5) * 6 }
    ];

    const sideQuests = storyEngine.checkSideQuests(varieties);

    res.json({
      success: true,
      data: {
        quests: sideQuests,
        marketSummary: storyEngine.generateMarketSummary(varieties)
      }
    });
  } catch (error) {
    console.error('获取支线任务失败:', error);
    res.status(500).json({ success: false, error: '获取支线任务失败' });
  }
});

// 获取任务运行时详情（用于 postmortem）
router.get('/:questId/runtime', async (req, res) => {
  try {
    const { questId } = req.params;
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const progress = await prisma.userProgress.findUnique({
      where: { userId }
    });
    if (!progress) {
      return res.status(404).json({ success: false, error: '任务进度不存在' });
    }

    const questProgress = progress.questProgress || {};
    const item = questProgress[questId];
    if (!item) {
      return res.status(404).json({ success: false, error: '任务运行时不存在' });
    }

    const runtime = item.runtime || {
      activePitfalls: item.activePitfalls || [],
      marketEvent: item.activeMarketEvent ? { id: item.activeMarketEvent } : null,
      interactions: [],
      pitfallOutcomes: [],
      loggedPitfalls: []
    };

    res.json({
      success: true,
      data: {
        questId,
        status: item.status || 'unknown',
        runtime,
        summary: {
          score: item.score,
          grade: item.grade,
          completed: item.completed,
          completedAt: item.completedAt,
          attempts: item.attempts || 0
        }
      }
    });
  } catch (error) {
    console.error('获取任务 runtime 失败:', error);
    res.status(500).json({ success: false, error: '获取任务 runtime 失败' });
  }
});

// ========== 任务基础路由 ==========

// 获取单个任务详情
router.get('/:questId', async (req, res) => {
  try {
    const { questId } = req.params;
    const questsData = require('../../data/quests.json');

    let quest = null;
    for (const quests of Object.values(questsData)) {
      const found = quests.find(q => q.id === questId);
      if (found) {
        quest = found;
        break;
      }
    }

    if (!quest) {
      return res.status(404).json({ success: false, error: '任务不存在' });
    }

    res.json({ success: true, data: quest });
  } catch (error) {
    console.error('获取任务详情失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 开始任务
router.post('/:questId/start', async (req, res) => {
  try {
    const { questId } = req.params;
    const userId = req.session?.userId;

    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const questsData = require('../../data/quests.json');
    let quest = null;
    for (const quests of Object.values(questsData)) {
      const found = quests.find(q => q.id === questId);
      if (found) {
        quest = found;
        break;
      }
    }

    if (!quest) {
      return res.status(404).json({ success: false, error: '任务不存在' });
    }

    // 获取用户进度
    let progress = await prisma.userProgress.findUnique({
      where: { userId }
    });

    if (!progress) {
      progress = await prisma.userProgress.create({
        data: { userId, questProgress: {} }
      });
    }

    const questProgress = progress.questProgress || {};

    // 检查是否解锁
    if (!checkUnlocked(quest, questProgress)) {
      return res.status(400).json({ success: false, error: '任务未解锁' });
    }

    const existing = questProgress[questId];
    if (existing?.status === 'completed') {
      return res.status(400).json({ success: false, error: '任务已完成，无需重复开始' });
    }

    // 若已有进行中的 runtime，直接复用，避免重抽坑位
    if (existing?.status === 'in_progress' && existing?.runtime?.activePitfalls) {
      return res.json({
        success: true,
        data: {
          quest,
          currentProgress: existing,
          pitfallCount: existing.runtime.activePitfalls.length,
          marketEvent: existing.runtime.marketEvent
            ? {
                name: existing.runtime.marketEvent.name,
                description: existing.runtime.marketEvent.description
              }
            : null
        }
      });
    }

    // 触发坑位系统（系统不会告诉玩家）
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const triggeredPitfalls = pitfallEngine.triggerPitfalls(quest, user);
    const marketEvent = pitfallEngine.rollMarketEvent(user.position || 'apprentice');

    const runtime = {
      activePitfalls: triggeredPitfalls.map((p) => p.id),
      marketEvent: marketEvent
        ? {
            id: marketEvent.id,
            name: marketEvent.name,
            description: marketEvent.description,
            effect: marketEvent.effect
          }
        : null,
      interactions: [],
      pitfallOutcomes: [],
      loggedPitfalls: []
    };

    // 更新任务状态为进行中
    questProgress[questId] = {
      ...questProgress[questId],
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      runtime,
      // 保留旧字段兼容 submit 逻辑
      activePitfalls: runtime.activePitfalls,
      activeMarketEvent: runtime.marketEvent?.id || null
    };

    await prisma.userProgress.update({
      where: { userId },
      data: { questProgress }
    });

    res.json({
      success: true,
      data: {
        quest,
        currentProgress: questProgress[questId],
        // 坑位信息混在任务数据中，不做特别标注
        pitfallCount: triggeredPitfalls.length,
        marketEvent: marketEvent ? { name: marketEvent.name, description: marketEvent.description } : null
      }
    });
  } catch (error) {
    console.error('开始任务失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 提交任务答案
router.post('/:questId/submit', async (req, res) => {
  try {
    const { questId } = req.params;
    const { answers, score, grade, evaluation } = req.body;
    const userId = req.session?.userId;
    const requestId = String(req.get('x-idempotency-key') || req.body?.requestId || '').trim() || null;

    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const questsData = require('../../data/quests.json');
    let quest = null;
    for (const quests of Object.values(questsData)) {
      const found = quests.find(q => q.id === questId);
      if (found) {
        quest = found;
        break;
      }
    }

    if (!quest) {
      return res.status(404).json({ success: false, error: '任务不存在' });
    }

    const submitResult = await prisma.$transaction(async (tx) => {
      const progress = await tx.userProgress.findUnique({
        where: { userId }
      });

      if (!progress) {
        const error = new Error('QUEST_NOT_STARTED');
        error.statusCode = 400;
        throw error;
      }

      const previousQuestProgress = progress.questProgress || {};
      const currentQuestProgress = previousQuestProgress[questId];
      if (!currentQuestProgress) {
        const error = new Error('QUEST_NOT_STARTED');
        error.statusCode = 400;
        throw error;
      }

      if (
        requestId &&
        currentQuestProgress?.lastSubmission?.requestId === requestId &&
        currentQuestProgress?.submitResult
      ) {
        return {
          replayed: true,
          data: currentQuestProgress.submitResult
        };
      }

      if (currentQuestProgress.status === 'completed') {
        return {
          replayed: true,
          data: buildSubmitResultFromProgress(currentQuestProgress)
        };
      }

      if (currentQuestProgress.status !== 'in_progress') {
        const error = new Error('QUEST_NOT_IN_PROGRESS');
        error.statusCode = 409;
        throw error;
      }

      const parsedScore = Number.isFinite(Number(score)) ? Number(score) : null;
      const isPassed = resolveQuestPassed({ grade, score: parsedScore, evaluation });
      const completedAt = new Date().toISOString();
      const attempts = (currentQuestProgress?.attempts || 0) + 1;

      let responseData = {
        passed: isPassed,
        grade,
        score: parsedScore,
        evaluation,
        rewards: null,
        pitfallFeedback: [],
        marketEventConsequence: null,
        hasPitfall: false
      };

      let userUpdateData = null;

      if (isPassed) {
        const user = await tx.user.findUnique({ where: { id: userId } });
        if (!user) {
          const error = new Error('USER_NOT_FOUND');
          error.statusCode = 404;
          throw error;
        }

        const rewards = quest.rewards || {};
        const runtimePitfalls = currentQuestProgress?.runtime?.activePitfalls || [];
        const activePitfallIds = runtimePitfalls.length > 0
          ? runtimePitfalls
          : (currentQuestProgress?.activePitfalls || []);
        const allPitfalls = pitfallEngine.getAllPitfalls();
        const pitfallConsequences = [];
        const pitfallHistory = user.pitfallHistory || { encountered: [], stats: { total: 0, avoided: 0 } };

        for (const pitfallId of activePitfallIds) {
          const pitfall = allPitfalls.find(p => p.id === pitfallId);
          if (!pitfall) continue;

          const evalData = req.body.data || { answers: req.body.answers || [] };
          if (!evalData.answers && req.body.answers) {
            evalData.answers = req.body.answers;
          }
          const avoided = evaluatePitfallAvoidance(pitfall, req.body.action || 'submit', evalData);
          pitfallHistory.encountered.push({ pitfallId, questId, avoided, timestamp: completedAt });
          pitfallHistory.stats.total += 1;
          if (avoided) pitfallHistory.stats.avoided += 1;

          if (!avoided) {
            pitfallConsequences.push({
              pitfallId: pitfall.id,
              name: pitfall.name,
              consequence: pitfall.consequence,
              learningPoint: pitfall.learningPoint
            });
          }
        }

        const activeMarketEventId = currentQuestProgress?.runtime?.marketEvent?.id || currentQuestProgress?.activeMarketEvent;
        let marketEventConsequence = null;
        if (activeMarketEventId) {
          const events = pitfallEngine.getAllMarketEvents();
          const event = events.find(e => e.id === activeMarketEventId);
          if (event) {
            marketEventConsequence = {
              name: event.name,
              description: event.description,
              effect: event.effect
            };
          }
        }

        const pitfallPenalty = pitfallConsequences.length * Math.floor((rewards.money || 0) * 0.15);
        const adjustedMoney = Math.max(0, (rewards.money || 0) - pitfallPenalty);
        const adjustedExperience = Math.max(0, Math.floor((rewards.experience || 0) * (pitfallConsequences.length > 0 ? 0.8 : 1)));
        const pitfallFeedback = pitfallConsequences.map(pc => ({
          name: pc.name,
          consequence: pc.consequence,
          learningPoint: pc.learningPoint
        }));

        responseData = {
          passed: isPassed,
          grade,
          score: parsedScore,
          evaluation,
          rewards: {
            ...quest.rewards,
            money: adjustedMoney,
            experience: adjustedExperience,
            penalty: pitfallPenalty > 0 ? pitfallPenalty : undefined
          },
          pitfallFeedback,
          marketEventConsequence,
          hasPitfall: pitfallFeedback.length > 0 || !!marketEventConsequence
        };

        userUpdateData = {
          experience: { increment: adjustedExperience },
          money: { increment: adjustedMoney },
          skillPoints: { increment: (rewards.skillPoints || 0) },
          pitfallHistory
        };

        const psychTrigger = analyzePsychTrigger(req.body, user);
        if (psychTrigger) {
          userUpdateData.psychologicalState = pitfallEngine.updatePsychologicalState(user, psychTrigger);
        }

        if (quest.isGraduation && rewards.promotion) {
          userUpdateData.position = rewards.promotion;
        }
      }

      const questProgress = {
        ...previousQuestProgress,
        [questId]: {
          ...currentQuestProgress,
          status: isPassed ? 'completed' : 'failed',
          completed: isPassed,
          completedAt,
          score: parsedScore,
          grade,
          answers,
          evaluation,
          attempts,
          lastSubmission: {
            requestId: requestId || `auto_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
            submittedAt: completedAt
          },
          submitResult: responseData
        }
      };

      const progressUpdate = await tx.userProgress.updateMany({
        where: {
          userId,
          updatedAt: progress.updatedAt
        },
        data: { questProgress }
      });

      if (progressUpdate.count === 0) {
        const latest = await tx.userProgress.findUnique({ where: { userId } });
        const latestQuest = latest?.questProgress?.[questId];
        if (latestQuest?.status === 'completed') {
          return {
            replayed: true,
            data: buildSubmitResultFromProgress(latestQuest)
          };
        }
        const error = new Error('QUEST_SUBMIT_CONFLICT');
        error.statusCode = 409;
        throw error;
      }

      if (isPassed && userUpdateData) {
        await tx.user.update({
          where: { id: userId },
          data: userUpdateData
        });
      }

      return {
        replayed: false,
        data: responseData
      };
    });

    return res.json({
      success: true,
      replayed: submitResult.replayed,
      data: submitResult.data
    });
  } catch (error) {
    if (error.message === 'QUEST_NOT_STARTED') {
      return res.status(400).json({ success: false, error: '未开始任务' });
    }
    if (error.message === 'QUEST_NOT_IN_PROGRESS') {
      return res.status(409).json({ success: false, error: '任务不在进行中，请重新开始' });
    }
    if (error.message === 'QUEST_SUBMIT_CONFLICT') {
      return res.status(409).json({ success: false, error: '任务提交冲突，请刷新后重试' });
    }
    if (error.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ success: false, error: '用户不存在' });
    }
    console.error('提交任务失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 辅助函数：检查任务是否解锁
function checkUnlocked(quest, userProgress) {
  if (!quest?.unlockCondition) return true;
  return Boolean(userProgress?.[quest.unlockCondition]?.completed);
}

function resolveQuestPassed({ grade, score, evaluation }) {
  const normalized = String(grade || '').trim().toLowerCase();
  const passGrades = new Set(['s', 'a', 'b', 'c', 'pass', 'passed', '通过']);
  const failGrades = new Set(['d', 'f', 'fail', 'failed', '不通过', '未通过']);

  if (passGrades.has(normalized)) return true;
  if (failGrades.has(normalized)) return false;

  if (evaluation && typeof evaluation === 'object' && typeof evaluation.canPromote === 'boolean') {
    return evaluation.canPromote;
  }

  if (Number.isFinite(score)) {
    return score >= 60;
  }

  return false;
}

function buildSubmitResultFromProgress(progressEntry = {}) {
  const snapshot = progressEntry?.submitResult || {};
  const pitfallFeedback = Array.isArray(snapshot.pitfallFeedback) ? snapshot.pitfallFeedback : [];

  return {
    passed: typeof snapshot.passed === 'boolean' ? snapshot.passed : Boolean(progressEntry.completed),
    grade: snapshot.grade ?? progressEntry.grade ?? null,
    score: snapshot.score ?? progressEntry.score ?? null,
    evaluation: snapshot.evaluation ?? progressEntry.evaluation ?? null,
    rewards: snapshot.rewards ?? null,
    pitfallFeedback,
    marketEventConsequence: snapshot.marketEventConsequence ?? null,
    hasPitfall: typeof snapshot.hasPitfall === 'boolean'
      ? snapshot.hasPitfall
      : (pitfallFeedback.length > 0 || Boolean(snapshot.marketEventConsequence))
  };
}

// 分析玩家心理触发条件
function analyzePsychTrigger(body, user) {
  const { answers, score, data } = body || {};
  const psychState = user.psychologicalState || { state: 'normal', intensity: 0 };

  // 连续亏损触发
  if (score !== undefined && score < 30 && psychState.intensity > 0.3) {
    return 'consecutive_loss';
  }

  // 大额盈利后过度自信
  if (score >= 90 && psychState.state === 'normal') {
    return 'big_win';
  }

  // FOMO 信号
  if (data?.fomoBehavior) {
    return 'fomo';
  }

  // 报复性交易
  if (data?.revengeTrading) {
    return 'revenge';
  }

  // 大额亏损
  if (data?.bigLoss) {
    return 'big_loss';
  }

  return null;
}

// 检查坑位惩罚
function checkPitfallPenalty(body, user) {
  const { data } = body || {};
  if (!data) return 0;

  let penalty = 0;

  // 满仓梭哈惩罚
  if (data.positionSize > 80) {
    penalty += Math.floor((user.money || 0) * 0.1);
  }

  // 高杠杆惩罚
  if (data.leverage > 20) {
    penalty += Math.floor((user.money || 0) * 0.05);
  }

  // 追涨惩罚
  if (data.chaseAfterRise) {
    penalty += Math.floor((user.money || 0) * 0.05);
  }

  return penalty;
}

// 评估坑位是否被规避
function evaluatePitfallAvoidance(pitfall, action, data) {
  // 基于回答内容的文本分析（处理 quiz 提交场景）
  if (data?.answers && Array.isArray(data.answers)) {
    return analyzeAnswersForPitfall(pitfall, data.answers);
  }

  // 根据坑位类型和玩家行为评估是否规避成功
  switch (pitfall.id) {
    case 'pitfall_overleverage':
      // 仓位不超过 50% 算规避
      return data?.positionSize <= 50;
    case 'pitfall_high_leverage':
      // 杠杆不超过 5x 算规避
      return data?.leverage <= 5;
    case 'pitfall_revenge_trade':
      // 亏损后不立即加大仓位算规避
      return !data?.aggressiveAfterLoss;
    case 'pitfall_debt_grind':
      // 亏损时不加仓算规避
      return !data?.addPositionOnLoss;
    case 'pitfall_chase_pump':
      // 大涨后不追涨算规避
      return !data?.chaseAfterRise;
    case 'pitfall_overcautious':
      // 适度参与不算过度保守
      return data?.participate && !data?.extremeCaution;
    default:
      // 默认随机（需要玩家自己发现并学习）
      return Math.random() > 0.6;
  }
}

// 分析文本回答是否规避了特定坑位
function analyzeAnswersForPitfall(pitfall, answers) {
  const allText = answers.join(' ').toLowerCase();

  // 根据坑位类别和关键词判断
  const safeKeywords = {
    // 杠杆类
    leverage: ['止损', '仓位控制', '风控', '分散', '轻仓', '合理杠杆', 'stop loss', 'risk management'],
    // 心理类
    psychology: ['冷静', '纪律', '计划', '不追涨', '等待信号', '不冲动', 'calm', 'discipline', 'plan'],
    // 技术类
    technical: ['止损', '技术指标', '趋势', '多时间框架', '成交量确认', '手续费', 'stop loss', 'trend'],
    // 策略类
    strategy: ['回测', '样本外', '手续费', '滑点', '多市场', '非线性', 'backtest', 'out of sample'],
    // 社交类
    social: ['独立思考', '验证', '多方求证', '不盲目跟风', '自己判断', 'independent', 'verify'],
    // 操作类
    operational: ['规则', '文档', '确认', '检查', '了解清楚', 'rules', 'check', 'verify'],
    // 黑天鹅类
    blackswan: ['风控', '分散', '保险', '对冲', '风险', 'risk control', 'hedge', 'diversify'],
    // 管理类
    management: ['资金管理', '仓位', '止损', '纪律', '计划', 'money management', 'plan', 'discipline']
  };

  const category = pitfall.category || 'technical';
  const keywords = safeKeywords[category] || safeKeywords.technical;

  // 如果回答中包含足够多的安全关键词（至少 2 个），认为规避了
  const matchCount = keywords.filter(kw => allText.includes(kw)).length;
  return matchCount >= 2;
}

module.exports = router;
