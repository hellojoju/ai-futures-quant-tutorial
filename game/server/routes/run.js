const express = require('express');
const prisma = require('../utils/prisma');
const { requireAuth } = require('../middleware/auth');
const { loadCards, loadContracts } = require('../utils/run-content');
const runEngine = require('../services/run-engine');
const { getActiveRunContext } = require('../services/run-context');
const { randomUUID } = require('crypto');

const router = express.Router();

function getSessionUserId(req) {
  return req.session?.userId;
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

function startOfWeek() {
  const now = new Date();
  const day = now.getDay();
  const diff = (day + 6) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff, 0, 0, 0, 0);
  return start;
}

function dateKeyOf(date) {
  const d = date instanceof Date ? date : new Date();
  return d.toISOString().slice(0, 10);
}

function getMetadata(run) {
  const value = run?.metadata;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  return {};
}

async function getOrCreateUserProgress(userId, tx = prisma) {
  let progress = await tx.userProgress.findUnique({
    where: { userId }
  });
  if (!progress) {
    progress = await tx.userProgress.create({
      data: { userId, questProgress: {} }
    });
  }
  return progress;
}

function toTagArray(value) {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

async function getLatestClosePrice(code, tx = prisma) {
  const kline = await tx.kline.findFirst({
    where: { code },
    orderBy: { timestamp: 'desc' }
  });
  if (!kline || !Number.isFinite(kline.close) || kline.close <= 0) {
    return null;
  }
  return kline.close;
}

function normalizeForJson(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalizeForJson);
  if (!value || typeof value !== 'object') return value;
  const next = {};
  Object.entries(value).forEach(([key, val]) => {
    next[key] = normalizeForJson(val);
  });
  return next;
}

async function executeTacticWithIdempotency({ req, userId, tacticId, runId, tx, exec }) {
  const requestId = String(req.get('x-idempotency-key') || req.body?.requestId || '').trim() || null;
  if (!requestId) {
    const data = await exec();
    return { replayed: false, data: normalizeForJson(data) };
  }

  const scope = `run.tactic.${String(tacticId)}`;
  const existing = await tx.idempotencyRecord.findUnique({
    where: {
      userId_scope_key: {
        userId,
        scope,
        key: requestId
      }
    }
  });

  if (existing) {
    return { replayed: true, data: existing.response };
  }

  const data = await exec();
  const snapshot = normalizeForJson(data);
  try {
    await tx.idempotencyRecord.create({
      data: {
        userId,
        scope,
        key: requestId,
        response: snapshot
      }
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      const hit = await tx.idempotencyRecord.findUnique({
        where: {
          userId_scope_key: {
            userId,
            scope,
            key: requestId
          }
        }
      });
      if (hit) return { replayed: true, data: hit.response };
    }
    throw error;
  }

  return { replayed: false, data: snapshot };
}

router.get('/content/cards', requireAuth, async (req, res) => {
  try {
    const cards = loadCards();
    res.json({ success: true, data: cards });
  } catch (error) {
    console.error('读取卡牌内容失败:', error);
    res.status(500).json({ error: '读取卡牌内容失败' });
  }
});

router.get('/content/contracts', requireAuth, async (req, res) => {
  try {
    const contracts = loadContracts();
    res.json({ success: true, data: contracts });
  } catch (error) {
    console.error('读取合同内容失败:', error);
    res.status(500).json({ error: '读取合同内容失败' });
  }
});

router.get('/active', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  try {
    const ctx = await prisma.$transaction(async (tx) => getActiveRunContext(tx, userId));
    if (!ctx) return res.json({ success: true, data: null });

    const runtime = ctx.attempt?.runtimeSummary && typeof ctx.attempt.runtimeSummary === 'object' && !Array.isArray(ctx.attempt.runtimeSummary)
      ? ctx.attempt.runtimeSummary
      : {};

    const tactics = (ctx.cards || [])
      .filter((c) => String(c.cardType) === 'TACTIC')
      .map((c) => ({ cardId: String(c.cardId), level: c.level }));

    res.json({
      success: true,
      data: {
        runId: ctx.run.id,
        attemptId: ctx.attempt.id,
        difficulty: ctx.run.difficulty,
        contractId: ctx.template?.id || null,
        contractName: ctx.template?.name || null,
        constraints: ctx.constraints || null,
        breathCooldownUntil: runtime?.breathCooldownUntil || null,
        breathLossStreak: runtime?.breathLossStreak || null,
        tactics
      }
    });
  } catch (error) {
    console.error('读取活动 Run 失败:', error);
    res.status(500).json({ error: '读取活动 Run 失败' });
  }
});

router.post('/start', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { seed, difficulty, metadata } = req.body || {};

  try {
    const existing = await prisma.run.findFirst({
      where: { userId, status: 'RUNNING' },
      orderBy: { startedAt: 'desc' },
      select: { id: true }
    });
    if (existing) {
      return res.status(409).json({ error: '已有进行中的 Run，请先结束或放弃' });
    }

    const run = await prisma.run.create({
      data: {
        userId,
        activeKey: `${userId}:RUNNING`,
        seed: seed != null ? String(seed) : null,
        difficulty: difficulty ? String(difficulty) : 'rookie',
        status: 'RUNNING',
        metadata: metadata ?? null
      }
    });
    res.json({ success: true, data: run });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: '已有进行中的 Run，请先结束或放弃' });
    }
    console.error('创建 Run 失败:', error);
    res.status(500).json({ error: '创建 Run 失败' });
  }
});

router.post('/:runId/contract/:templateId/start', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId, templateId } = req.params;
  const { params, templateVersion } = req.body || {};

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) {
      return res.status(404).json({ error: 'Run 不存在' });
    }
    if (run.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Run 已结束' });
    }

    const currentMetadata = getMetadata(run);
    const dealtContract = currentMetadata?.nextContract;
    const dealtId = dealtContract?.templateId ? String(dealtContract.templateId) : null;
    const normalizedTemplateId = String(templateId);

    if (!dealtId) {
      return res.status(400).json({ error: '合同尚未发放，请先抽取下一合同' });
    }
    if (dealtId !== normalizedTemplateId) {
      return res.status(400).json({ error: '只能启动当前已发放的合同' });
    }

    const contractsData = loadContracts();
    const template = runEngine.getContractTemplate(contractsData, normalizedTemplateId);
    if (!template) {
      return res.status(400).json({ error: '合同模板不存在' });
    }

    const attempt = await prisma.$transaction(async (tx) => {
      const existingAttempt = await tx.contractAttempt.findFirst({
        where: { userId, runId: run.id, status: 'IN_PROGRESS' },
        select: { id: true }
      });
      if (existingAttempt) {
        const err = new Error('ATTEMPT_EXISTS');
        err.statusCode = 409;
        throw err;
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { money: true }
      });

      const inputParams = params && typeof params === 'object' ? params : {};
      const snapshot = inputParams.snapshot && typeof inputParams.snapshot === 'object' ? inputParams.snapshot : {};
      const nextParams = {
        ...inputParams,
        snapshot: {
          ...snapshot,
          moneyStart: Number.isFinite(Number(snapshot.moneyStart)) ? Number(snapshot.moneyStart) : Number(user?.money || 0)
        }
      };

      const created = await tx.contractAttempt.create({
        data: {
          userId,
          runId: run.id,
          templateId: normalizedTemplateId,
          templateVersion: templateVersion != null ? String(templateVersion) : null,
          status: 'IN_PROGRESS',
          params: nextParams
        }
      });

      const history = Array.isArray(currentMetadata.contractHistory) ? currentMetadata.contractHistory : [];
      const nextMetadata = {
        ...currentMetadata,
        nextContract: null,
        contractHistory: history.concat([
          { templateId: dealtId, dealtAt: dealtContract?.dealtAt || null, startedAt: new Date().toISOString() }
        ])
      };
      await tx.run.update({
        where: { id: run.id },
        data: { metadata: nextMetadata }
      });
      return created;
    });

    res.json({ success: true, data: attempt });
  } catch (error) {
    if (error?.message === 'ATTEMPT_EXISTS' || error?.statusCode === 409) {
      return res.status(409).json({ error: '已有进行中的合同' });
    }
    console.error('创建合同尝试失败:', error);
    res.status(500).json({ error: '创建合同尝试失败' });
  }
});

router.post('/:runId/contract/:attemptId/finish', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId, attemptId } = req.params;
  const scoreBreakdown = req.body?.scoreBreakdown;

  try {
    const attempt = await prisma.contractAttempt.findFirst({
      where: { id: attemptId, runId, userId }
    });
    if (!attempt) {
      return res.status(404).json({ error: '合同尝试不存在' });
    }
    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ error: '合同尝试已结束' });
    }

    const now = new Date();
    const attemptParams = attempt.params && typeof attempt.params === 'object' ? attempt.params : {};
    const snapshot = attemptParams.snapshot && typeof attemptParams.snapshot === 'object' ? attemptParams.snapshot : {};
    const moneyStart = Number.isFinite(Number(snapshot.moneyStart)) ? Number(snapshot.moneyStart) : null;

    const [moneyEndUser, trades, liquidateRecord, liquidatedPosition, stopOrder, stopPosition] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { money: true } }),
      prisma.tradeRecord.findMany({
        where: {
          userId,
          OR: [
            { attemptId: attempt.id },
            { attemptId: null, createdAt: { gte: attempt.startedAt, lte: now } }
          ]
        },
        orderBy: { createdAt: 'asc' },
        select: { realizedPnl: true, fee: true, slippage: true, fundingFee: true }
      }),
      prisma.tradeRecord.findFirst({
        where: {
          userId,
          action: 'LIQUIDATE',
          OR: [
            { attemptId: attempt.id },
            { attemptId: null, createdAt: { gte: attempt.startedAt, lte: now } }
          ]
        },
        select: { id: true }
      }),
      prisma.position.findFirst({
        where: {
          userId,
          status: 'LIQUIDATED',
          OR: [
            { attemptId: attempt.id },
            { attemptId: null, updatedAt: { gte: attempt.startedAt, lte: now } }
          ]
        },
        select: { id: true }
      }),
      prisma.order.findFirst({
        where: {
          AND: [
            {
              userId,
              OR: [
                { attemptId: attempt.id },
                { attemptId: null, createdAt: { gte: attempt.startedAt, lte: now } }
              ]
            },
            { OR: [{ type: 'STOP' }, { stopPrice: { not: null } }, { takeProfitPrice: { not: null } }] }
          ]
        },
        select: { id: true }
      }),
      prisma.position.findFirst({
        where: {
          AND: [
            {
              userId,
              OR: [
                { attemptId: attempt.id },
                { attemptId: null, updatedAt: { gte: attempt.startedAt, lte: now } }
              ]
            },
            { OR: [{ stopLossPrice: { not: null } }, { takeProfitPrice: { not: null } }] }
          ]
        },
        select: { id: true }
      })
    ]);

    const tradesCount = trades.length;
    const moneyEnd = Number(moneyEndUser?.money || 0);
    const start = moneyStart != null ? moneyStart : moneyEnd;
    const pnl = moneyEnd - start;

    let equity = start;
    let peak = start;
    let worst = 0;
    for (const t of trades) {
      equity += Number(t.realizedPnl || 0) - Number(t.fee || 0) - Number(t.slippage || 0) - Number(t.fundingFee || 0);
      if (equity > peak) peak = equity;
      const dd = peak - equity;
      if (dd > worst) worst = dd;
    }
    const drawdownApprox = worst;
    const liquidated = Boolean(liquidateRecord || liquidatedPosition);
    const hadStopLoss = Boolean(stopOrder || stopPosition);

    const existingRuntimeSummary = attempt.runtimeSummary && typeof attempt.runtimeSummary === 'object' && !Array.isArray(attempt.runtimeSummary)
      ? attempt.runtimeSummary
      : {};
    const violations = Array.isArray(existingRuntimeSummary.violations) ? existingRuntimeSummary.violations : [];

    const incomingNotes = (() => {
      const notes = scoreBreakdown?.explain?.notes;
      return Array.isArray(notes) ? notes.map((v) => String(v)).slice(0, 10) : [];
    })();

    const mergedExplain = {
      trades: tradesCount,
      pnl,
      drawdownApprox,
      liquidated,
      hadStopLoss,
      maxDrawdown: drawdownApprox,
      violationsCount: violations.length,
      notes: ['auto-explain'].concat(incomingNotes)
    };

    const contractsData = loadContracts();
    const template = runEngine.getContractTemplate(contractsData, attempt.templateId);
    const runCards = await prisma.runCard.findMany({
      where: { runId: attempt.runId, userId },
      select: { cardId: true, cardType: true, level: true }
    });
    const computed = template
      ? runEngine.computeAttemptResult({ template, explain: mergedExplain, cards: runCards, runtimeSummary: existingRuntimeSummary })
      : null;

    const baseBreakdown = computed
      ? computed.scoreBreakdown
      : {
          objective: 0,
          risk: 0,
          execution: 0,
          buildFit: 0,
          violations: 0,
          total: 0,
          explain: mergedExplain
        };

    const normalizedBreakdown = runEngine.normalizeScoreBreakdown(baseBreakdown);
    const finalPassed = computed ? computed.passed : false;
    const finalScore = computed ? computed.score : normalizedBreakdown.total;
    const finalGrade = computed ? computed.grade : attempt.grade;

    const style = (() => {
      if (!template) return null;
      const r = runEngine.computeStyleScores({
        template,
        explain: normalizedBreakdown.explain,
        cards: runCards,
        violations,
        runtimeSummary: existingRuntimeSummary
      });
      const failureTag = runEngine.pickFailureTag({
        explain: normalizedBreakdown.explain,
        violations,
        runtimeSummary: existingRuntimeSummary
      });
      const nextHook = runEngine.pickNextHook({ primaryStyleId: r.primaryStyleId, failureTag });
      return { ...r, failureTag, nextHook };
    })();

    const cardsData = loadCards();
    const postmortem = template
      ? runEngine.generatePostmortem({
          cardsData,
          template,
          scoreBreakdown: { ...normalizedBreakdown, passed: finalPassed, score: finalScore, grade: finalGrade },
          explain: normalizedBreakdown.explain,
          violations,
          cards: runCards,
          style,
          runtimeSummary: existingRuntimeSummary
        })
      : null;

    const mergedRuntimeSummary = (() => {
      const base = { ...existingRuntimeSummary };
      if (style) base.style = style;
      if (postmortem) base.postmortem = postmortem;
      return base;
    })();

    const updated = await prisma.contractAttempt.update({
      where: { id: attempt.id },
      data: {
        status: 'FINISHED',
        passed: finalPassed,
        score: finalScore,
        grade: finalGrade,
        scoreBreakdown: normalizedBreakdown,
        runtimeSummary: Object.keys(mergedRuntimeSummary).length ? mergedRuntimeSummary : null,
        linkedEntities: attempt.linkedEntities ?? null,
        finishedAt: now
      }
    });

    const runRow = await prisma.run.findFirst({
      where: { id: attempt.runId, userId },
      select: { id: true, metadata: true }
    });
    if (runRow) {
      const runMeta = runRow.metadata && typeof runRow.metadata === 'object' && !Array.isArray(runRow.metadata) ? runRow.metadata : {};
      const progress = runMeta.progress && typeof runMeta.progress === 'object' && !Array.isArray(runMeta.progress) ? runMeta.progress : {};
      const completedAttempts = Number.isFinite(Number(progress.completedAttempts))
        ? Math.max(0, Math.floor(Number(progress.completedAttempts)))
        : 0;
      const nextMeta = {
        ...runMeta,
        progress: {
          ...progress,
          completedAttempts: completedAttempts + 1
        }
      };
      await prisma.run.update({
        where: { id: runRow.id },
        data: { metadata: nextMeta }
      });
    }

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('结算合同尝试失败:', error);
    res.status(500).json({ error: '结算合同尝试失败' });
  }
});

router.post('/:runId/choice', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;
  const { cardId, cardType, level, source, dealId } = req.body || {};

  if (!cardId || !cardType) {
    return res.status(400).json({ error: 'cardId 与 cardType 不能为空' });
  }

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) {
      return res.status(404).json({ error: 'Run 不存在' });
    }
    if (run.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Run 已结束' });
    }

    const currentMetadata = getMetadata(run);
    const nextChoice = currentMetadata?.nextChoice;
    if (!nextChoice) {
      return res.status(400).json({ error: '请先获取三选一候选' });
    }

    const expectedDealId = nextChoice?.dealId ? String(nextChoice.dealId) : null;
    if (!expectedDealId || !dealId || String(dealId) !== expectedDealId) {
      return res.status(400).json({ error: '选牌已过期或不匹配，请重新获取候选' });
    }

    const items = Array.isArray(nextChoice?.items) ? nextChoice.items : [];
    const selected = items.find((item) => String(item?.cardId) === String(cardId)) || null;
    if (!selected) {
      return res.status(400).json({ error: 'cardId 不在本次候选中' });
    }

    const cardsData = loadCards();
    const defs = Array.isArray(cardsData?.cards) ? cardsData.cards : [];
    const defById = new Map(defs.map((c) => [String(c?.id), c]));
    const def = defs.find((c) => String(c?.id) === String(cardId)) || null;
    const normalizedType = def?.type ? String(def.type) : String(selected?.cardType || cardType);
    const maxLevel = def?.maxLevel ? Math.max(1, Math.floor(Number(def.maxLevel))) : 1;

    const record = await prisma.$transaction(async (tx) => {
      const allCards = await tx.runCard.findMany({
        where: { runId: run.id, userId },
        select: { cardId: true, cardType: true, level: true }
      });

      const existingSame = allCards.find((c) => String(c.cardId) === String(cardId)) || null;
      if (existingSame && existingSame.level >= maxLevel) {
        const err = new Error('MAX_LEVEL');
        err._code = 'MAX_LEVEL';
        throw err;
      }

      const coreExisting = allCards.find((c) => String(c.cardType) === 'CORE') || null;
      if (normalizedType === 'CORE' && coreExisting && String(coreExisting.cardId) !== String(cardId)) {
        const err = new Error('CORE_EXISTS');
        err._code = 'CORE_EXISTS';
        throw err;
      }

      const group = def?.exclusiveGroup ? String(def.exclusiveGroup) : null;
      if (group) {
        const conflict = allCards.find((c) => {
          if (String(c.cardId) === String(cardId)) return false;
          const other = defById.get(String(c.cardId));
          const otherGroup = other?.exclusiveGroup ? String(other.exclusiveGroup) : null;
          return otherGroup === group;
        });
        if (conflict) {
          const err = new Error('EXCLUSIVE_GROUP');
          err._code = 'EXCLUSIVE_GROUP';
          throw err;
        }
      }

      const moduleCount = allCards.filter((c) => String(c.cardType) === 'MODULE').length;
      const tacticCount = allCards.filter((c) => String(c.cardType) === 'TACTIC').length;

      if (!existingSame && normalizedType === 'MODULE' && moduleCount >= 6) {
        const err = new Error('MODULE_LIMIT');
        err._code = 'MODULE_LIMIT';
        throw err;
      }
      if (!existingSame && normalizedType === 'TACTIC' && tacticCount >= 3) {
        const err = new Error('TACTIC_LIMIT');
        err._code = 'TACTIC_LIMIT';
        throw err;
      }

      const normalizedLevel = existingSame ? Math.min(maxLevel, existingSame.level + 1) : 1;

      const created = await tx.runCard.upsert({
        where: {
          runId_cardId: { runId: run.id, cardId: String(cardId) }
        },
        update: {
          cardType: normalizedType,
          level: normalizedLevel,
          source: source != null ? String(source) : null
        },
        create: {
          userId,
          runId: run.id,
          cardId: String(cardId),
          cardType: normalizedType,
          level: normalizedLevel,
          source: source != null ? String(source) : null
        }
      });

      if (currentMetadata?.nextChoice) {
        const history = Array.isArray(currentMetadata.choiceHistory) ? currentMetadata.choiceHistory : [];
        const nextMetadata = {
          ...currentMetadata,
          nextChoice: null,
          choiceHistory: history.concat([
            { dealId: String(dealId), picked: { cardId: String(cardId), cardType: String(cardType), level: normalizedLevel }, pickedAt: new Date().toISOString() }
          ])
        };
        await tx.run.update({
          where: { id: run.id },
          data: { metadata: nextMetadata }
        });
      }

      return created;
    });

    res.json({ success: true, data: record });
  } catch (error) {
    if (error?._code === 'CORE_EXISTS') return res.status(400).json({ error: '本局只能选择一个 Core' });
    if (error?._code === 'MODULE_LIMIT') return res.status(400).json({ error: '本局 Module 已达上限' });
    if (error?._code === 'TACTIC_LIMIT') return res.status(400).json({ error: '本局 Tactic 已达上限' });
    if (error?._code === 'MAX_LEVEL') return res.status(400).json({ error: '该卡已达最高等级' });
    if (error?._code === 'EXCLUSIVE_GROUP') return res.status(400).json({ error: '该卡与当前构筑冲突（互斥）' });
    console.error('写入选牌失败:', error);
    res.status(500).json({ error: '写入选牌失败' });
  }
});

router.post('/:runId/finish', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;
  const { status } = req.body || {};

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) {
      return res.status(404).json({ error: 'Run 不存在' });
    }
    if (run.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Run 已结束' });
    }

    const attempts = await prisma.contractAttempt.findMany({
      where: { runId: run.id, userId, status: 'FINISHED' },
      orderBy: { startedAt: 'asc' },
      select: { score: true, grade: true, passed: true, scoreBreakdown: true, runtimeSummary: true }
    });
    const runCards = await prisma.runCard.findMany({
      where: { runId: run.id, userId },
      select: { cardId: true, cardType: true, level: true }
    });
    const cardsData = loadCards();
    const computedSummary = runEngine.generateRunSummary({ cardsData, attempts, runCards });
    const nextScore = computedSummary.avg;
    const nextGrade = computedSummary.grade;
    const nextSummary = computedSummary;
    const nextStatus = status && ['FINISHED', 'ABANDONED'].includes(String(status)) ? String(status) : 'FINISHED';

    const updated = await prisma.$transaction(async (tx) => {
      const updatedRun = await tx.run.update({
        where: { id: run.id },
        data: {
          status: nextStatus,
          activeKey: null,
          score: nextScore,
          grade: nextGrade,
          summary: nextSummary,
          finishedAt: new Date()
        }
      });

      const progress = await getOrCreateUserProgress(userId, tx);
      const questProgress = progress.questProgress && typeof progress.questProgress === 'object' && !Array.isArray(progress.questProgress)
        ? { ...progress.questProgress }
        : {};
      const runBeta = questProgress.runBeta && typeof questProgress.runBeta === 'object' && !Array.isArray(questProgress.runBeta)
        ? { ...questProgress.runBeta }
        : {};
      const styleMastery = runBeta.styleMastery && typeof runBeta.styleMastery === 'object' && !Array.isArray(runBeta.styleMastery)
        ? { ...runBeta.styleMastery }
        : {};
      const careerExams = runBeta.careerExams && typeof runBeta.careerExams === 'object' && !Array.isArray(runBeta.careerExams)
        ? { ...runBeta.careerExams }
        : {};

      const nowIso = new Date().toISOString();
      const primaryStyleId = nextSummary?.primaryStyleId ? String(nextSummary.primaryStyleId) : null;

      const attemptList = Array.isArray(attempts) ? attempts : [];
      const allNoViolation = attemptList.length > 0 && attemptList.every((a) => Number(a?.scoreBreakdown?.explain?.violationsCount || 0) === 0);
      const allNoLiq = attemptList.length > 0 && attemptList.every((a) => !a?.scoreBreakdown?.explain?.liquidated);
      const allStopLoss = attemptList.length > 0 && attemptList.every((a) => a?.scoreBreakdown?.explain?.hadStopLoss === true);
      const allLowFreq = attemptList.length > 0 && attemptList.every((a) => {
        const t = Number(a?.scoreBreakdown?.explain?.trades || 0);
        return t > 0 && t <= 2;
      });
      const trendPassed = attemptList.filter((a) => String(a?.runtimeSummary?.style?.primaryStyleId || '') === 'trend' && a?.passed === true).length;
      const recoveryTriggered = attemptList.some((a) => Number(a?.runtimeSummary?.breathLossStreak || 0) >= 2);

      const styleTaskCompleted = (() => {
        if (!primaryStyleId) return false;
        if (primaryStyleId === 'discipline') return allNoViolation && allStopLoss && allNoLiq;
        if (primaryStyleId === 'precision') return allLowFreq;
        if (primaryStyleId === 'trend') return trendPassed >= 2;
        if (primaryStyleId === 'volatility') return allNoLiq;
        if (primaryStyleId === 'recovery') return recoveryTriggered && allNoLiq;
        return false;
      })();

      if (primaryStyleId && styleTaskCompleted) {
        const current = styleMastery[primaryStyleId] && typeof styleMastery[primaryStyleId] === 'object' && !Array.isArray(styleMastery[primaryStyleId])
          ? styleMastery[primaryStyleId]
          : {};
        const xp = Number.isFinite(Number(current.xp)) ? Number(current.xp) : 0;
        const nextXp = xp + 1;
        const nextLevel = Math.min(5, 1 + Math.floor(nextXp / 3));
        styleMastery[primaryStyleId] = { xp: nextXp, level: nextLevel, updatedAt: nowIso };
      }

      const gradeRank = (g) => (g === 'S' ? 5 : g === 'A' ? 4 : g === 'B' ? 3 : g === 'C' ? 2 : g === 'D' ? 1 : 0);
      const passExam = (key) => {
        const current = careerExams[key] && typeof careerExams[key] === 'object' && !Array.isArray(careerExams[key]) ? careerExams[key] : {};
        if (current.passed === true) return;
        careerExams[key] = { ...current, passed: true, passedAt: nowIso };
      };

      const cleanExecutionCount = attemptList.filter((a) => {
        const violationsCount = Number(a?.scoreBreakdown?.explain?.violationsCount || 0);
        const trades = Number(a?.scoreBreakdown?.explain?.trades || 0);
        return violationsCount === 0 && trades > 0;
      }).length;
      if (cleanExecutionCount >= 3) passExam('exam_basic_operator');
      if (primaryStyleId === 'trend' && gradeRank(String(updatedRun.grade || '')) >= 4) passExam('exam_trend');
      if (primaryStyleId === 'recovery' && recoveryTriggered && allNoLiq) passExam('exam_recovery');

      const last2 = await tx.run.findMany({
        where: { userId, finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        take: 2,
        select: { summary: true }
      });
      if (last2.length === 2 && last2.every((r) => String(r?.summary?.failureTagTop || '') !== 'liquidated')) {
        passExam('exam_risk');
      }

      questProgress.runBeta = {
        ...runBeta,
        styleMastery,
        careerExams
      };

      await tx.userProgress.update({
        where: { userId },
        data: { questProgress }
      });

      return updatedRun;
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('结束 Run 失败:', error);
    res.status(500).json({ error: '结束 Run 失败' });
  }
});

router.get('/history', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const limit = Math.min(50, Math.max(1, Number(req.query?.limit || 20)));

  try {
    const runs = await prisma.run.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: limit
    });
    res.json({ success: true, data: runs });
  } catch (error) {
    console.error('获取 Run 历史失败:', error);
    res.status(500).json({ error: '获取 Run 历史失败' });
  }
});

router.get('/daily-goals', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const since = startOfToday();
  const dateKey = dateKeyOf(since);

  try {
    const runsToday = await prisma.run.findMany({
      where: { userId, finishedAt: { gte: since } },
      orderBy: { finishedAt: 'desc' },
      take: 20
    });

    const bestGrade = runsToday.map((r) => String(r.grade || '')).find((g) => g) || null;
    const gradeRank = (g) => (g === 'S' ? 5 : g === 'A' ? 4 : g === 'B' ? 3 : g === 'C' ? 2 : g === 'D' ? 1 : 0);
    const bestGradeToday = runsToday.reduce((best, r) => (gradeRank(String(r.grade || '')) > gradeRank(best) ? String(r.grade || '') : best), '');

    const isLowFreqRun = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.lowFreq === 'boolean') return flags.lowFreq;
      return false;
    };
    const isNoViolation = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.noViolation === 'boolean') return flags.noViolation;
      return String(r?.summary?.failureTagTop || '') !== 'violation';
    };
    const isNoLiquidation = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.noLiquidation === 'boolean') return flags.noLiquidation;
      return String(r?.summary?.failureTagTop || '') !== 'liquidated';
    };
    const cleanAttemptsCount = (r) => {
      const counts = r?.summary?.counts && typeof r.summary.counts === 'object' && !Array.isArray(r.summary.counts) ? r.summary.counts : {};
      return Number.isFinite(Number(counts.cleanAttempts)) ? Number(counts.cleanAttempts) : 0;
    };
    const trendPassedCount = (r) => {
      const counts = r?.summary?.counts && typeof r.summary.counts === 'object' && !Array.isArray(r.summary.counts) ? r.summary.counts : {};
      if (Number.isFinite(Number(counts.trendPassed))) return Number(counts.trendPassed);
      const dist = r?.summary?.distribution && typeof r.summary.distribution === 'object' && !Array.isArray(r.summary.distribution) ? r.summary.distribution : {};
      return Number.isFinite(Number(dist.trend)) ? Number(dist.trend) : 0;
    };
    const streak = (runs, predicate) => {
      let n = 0;
      for (const r of runs) {
        if (predicate(r)) n += 1;
        else break;
      }
      return n;
    };

    const hasA = runsToday.some((r) => gradeRank(String(r.grade || '')) >= 4);
    const noLiquidationRun = runsToday.some((r) => isNoLiquidation(r));
    const cleanAttempt = runsToday.reduce((sum, r) => sum + cleanAttemptsCount(r), 0) >= 1;
    const trendTwoStages = (() => {
      return runsToday.reduce((sum, r) => sum + trendPassedCount(r), 0) >= 2;
    })();
    const lowFreqRun = runsToday.some((r) => {
      return isLowFreqRun(r);
    });
    const recoverySave = runsToday.some((r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      return flags.recoverySave === true;
    });

    const goals = [
      {
        id: 'goal_a_run',
        title: '打出一局 A',
        description: '今天完成 1 局 A 或 S',
        completed: hasA,
        progress: { current: hasA ? 1 : 0, target: 1 }
      },
      {
        id: 'goal_no_liq',
        title: '不爆仓',
        description: '今天完成 1 局无强平',
        completed: noLiquidationRun,
        progress: { current: noLiquidationRun ? 1 : 0, target: 1 }
      },
      {
        id: 'goal_clean_attempt',
        title: '干净执行',
        description: '今天完成 1 关无违规且设止损',
        completed: cleanAttempt,
        progress: { current: cleanAttempt ? 1 : 0, target: 1 }
      },
      {
        id: 'goal_trend_two',
        title: '趋势过两关',
        description: '今天用趋势跟随流通过 2 关',
        completed: trendTwoStages,
        progress: { current: trendTwoStages ? 2 : 0, target: 2 }
      },
      {
        id: 'goal_low_freq',
        title: '低频完成一局',
        description: '今天完成 1 局低频（每关交易 ≤ 2）',
        completed: lowFreqRun,
        progress: { current: lowFreqRun ? 1 : 0, target: 1 }
      },
      {
        id: 'goal_recovery_save',
        title: '自救一次',
        description: '今天触发连亏后仍能收手并通过关卡',
        completed: recoverySave,
        progress: { current: recoverySave ? 1 : 0, target: 1 }
      }
    ];

    res.json({
      success: true,
      data: {
        dateKey,
        goals,
        summary: {
          runsToday: runsToday.length,
          bestGradeToday: bestGradeToday || bestGrade,
          streakNoViolation: streak(runsToday, (r) => isNoViolation(r)),
          streakNoLiquidation: streak(runsToday, (r) => isNoLiquidation(r)),
          streakA: streak(runsToday, (r) => gradeRank(String(r.grade || '')) >= 4),
          streakLowFreq: streak(runsToday, (r) => isLowFreqRun(r))
        }
      }
    });
  } catch (error) {
    console.error('获取当日目标失败:', error);
    res.status(500).json({ error: '获取当日目标失败' });
  }
});

router.get('/weekly-goals', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const since = startOfWeek();
  const weekKey = dateKeyOf(since);

  try {
    const runsWeek = await prisma.run.findMany({
      where: { userId, finishedAt: { gte: since } },
      orderBy: { finishedAt: 'desc' },
      take: 60
    });

    const gradeRank = (g) => (g === 'S' ? 5 : g === 'A' ? 4 : g === 'B' ? 3 : g === 'C' ? 2 : g === 'D' ? 1 : 0);
    const isLowFreqRun = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.lowFreq === 'boolean') return flags.lowFreq;
      return false;
    };
    const isNoViolation = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.noViolation === 'boolean') return flags.noViolation;
      return String(r?.summary?.failureTagTop || '') !== 'violation';
    };
    const isNoLiquidation = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.noLiquidation === 'boolean') return flags.noLiquidation;
      return String(r?.summary?.failureTagTop || '') !== 'liquidated';
    };
    const isAllStopLoss = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags) ? r.summary.flags : {};
      if (typeof flags.allStopLoss === 'boolean') return flags.allStopLoss;
      return false;
    };
    const streak = (runs, predicate) => {
      let n = 0;
      for (const r of runs) {
        if (predicate(r)) n += 1;
        else break;
      }
      return n;
    };

    const runsNoViolation = runsWeek.filter((r) => isNoViolation(r));
    const runsNoLiq = runsWeek.filter((r) => isNoLiquidation(r));
    const runsLowFreq = runsWeek.filter((r) => isLowFreqRun(r));

    const byStyle = (styleId) => runsWeek.filter((r) => String(r?.summary?.primaryStyleId || '') === String(styleId));

    const goals = [
      {
        id: 'week_no_violation_3',
        title: '三局无违规通关',
        description: '本周完成 3 局无违规',
        completed: runsNoViolation.length >= 3,
        progress: { current: Math.min(3, runsNoViolation.length), target: 3 }
      },
      {
        id: 'week_low_freq_a_2',
        title: '低频 A 两次',
        description: '本周完成 2 次低频且达到 A 或 S',
        completed: runsLowFreq.filter((r) => gradeRank(String(r.grade || '')) >= 4).length >= 2,
        progress: { current: Math.min(2, runsLowFreq.filter((r) => gradeRank(String(r.grade || '')) >= 4).length), target: 2 }
      },
      {
        id: 'week_trend_perfect_1',
        title: '趋势完美局',
        description: '本周完成 1 局趋势跟随并达到 A 或 S',
        completed: byStyle('trend').some((r) => gradeRank(String(r.grade || '')) >= 4),
        progress: { current: byStyle('trend').some((r) => gradeRank(String(r.grade || '')) >= 4) ? 1 : 0, target: 1 }
      },
      {
        id: 'week_volatility_survive_2',
        title: '波动事件生存两次',
        description: '本周完成 2 局波动防御且不强平',
        completed: byStyle('volatility').filter((r) => isNoLiquidation(r)).length >= 2,
        progress: { current: Math.min(2, byStyle('volatility').filter((r) => isNoLiquidation(r)).length), target: 2 }
      },
      {
        id: 'week_discipline_clean_2',
        title: '守纪干净两次',
        description: '本周完成 2 局守纪风控（无违规 + 有止损）',
        completed: byStyle('discipline').filter((r) => isNoViolation(r) && isAllStopLoss(r)).length >= 2,
        progress: { current: Math.min(2, byStyle('discipline').filter((r) => isNoViolation(r) && isAllStopLoss(r)).length), target: 2 }
      },
      {
        id: 'week_recovery_pass_1',
        title: '恢复通过一次',
        description: '本周完成 1 局恢复应急并不强平',
        completed: byStyle('recovery').some((r) => isNoLiquidation(r)),
        progress: { current: byStyle('recovery').some((r) => isNoLiquidation(r)) ? 1 : 0, target: 1 }
      }
    ];

    res.json({
      success: true,
      data: {
        weekKey,
        goals,
        summary: {
          runsWeek: runsWeek.length,
          streakNoViolation: streak(runsWeek, (r) => isNoViolation(r)),
          streakNoLiquidation: streak(runsWeek, (r) => isNoLiquidation(r)),
          streakA: streak(runsWeek, (r) => gradeRank(String(r.grade || '')) >= 4),
          streakLowFreq: streak(runsWeek, (r) => isLowFreqRun(r))
        }
      }
    });
  } catch (error) {
    console.error('获取每周目标失败:', error);
    res.status(500).json({ error: '获取每周目标失败' });
  }
});

router.get('/profile', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);

  try {
    const contractsData = loadContracts();
    const templates = Array.isArray(contractsData?.templates) ? contractsData.templates : [];
    const templateById = new Map(templates.map((t) => [String(t?.id), t]));
    const finaleTemplateIds = new Set(
      templates
        .filter((t) => String(t?.drama || '') === 'finale' || Number(t?.stage) === 4)
        .map((t) => String(t?.id))
    );

    const runs = await prisma.run.findMany({
      where: { userId, finishedAt: { not: null } },
      orderBy: { finishedAt: 'desc' },
      take: 200,
      select: { id: true, score: true, grade: true, status: true, finishedAt: true, summary: true }
    });

    const progress = await prisma.userProgress.findUnique({
      where: { userId },
      select: { questProgress: true }
    });
    const questProgress = progress?.questProgress && typeof progress.questProgress === 'object' && !Array.isArray(progress.questProgress)
      ? progress.questProgress
      : {};
    const runBeta = questProgress.runBeta && typeof questProgress.runBeta === 'object' && !Array.isArray(questProgress.runBeta)
      ? questProgress.runBeta
      : {};
    const styleMastery = runBeta.styleMastery && typeof runBeta.styleMastery === 'object' && !Array.isArray(runBeta.styleMastery)
      ? runBeta.styleMastery
      : {};
    const careerExams = runBeta.careerExams && typeof runBeta.careerExams === 'object' && !Array.isArray(runBeta.careerExams)
      ? runBeta.careerExams
      : {};

    const recentRuns = runs.slice(0, 10).map((r) => ({
      id: r.id,
      finishedAt: r.finishedAt,
      score: r.score,
      grade: r.grade,
      status: r.status,
      primaryStyleId: r?.summary?.primaryStyleId || null,
      failureTagTop: r?.summary?.failureTagTop || null,
      nextHook: r?.summary?.nextHook || null
    }));

    const styleDistributionLast10 = (() => {
      const m = new Map();
      for (const r of recentRuns) {
        const k = r.primaryStyleId ? String(r.primaryStyleId) : 'unknown';
        m.set(k, (m.get(k) || 0) + 1);
      }
      return Object.fromEntries(Array.from(m.entries()));
    })();

    const mistakeTop = (() => {
      const m = new Map();
      for (const r of runs) {
        const k = r?.summary?.failureTagTop ? String(r.summary.failureTagTop) : null;
        if (!k) continue;
        m.set(k, (m.get(k) || 0) + 1);
      }
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, count]) => ({ tag: k, count }));
    })();

    const getFlags = (r) => {
      const flags = r?.summary?.flags && typeof r.summary.flags === 'object' && !Array.isArray(r.summary.flags)
        ? r.summary.flags
        : {};
      return flags;
    };
    const isNoViolation = (r) => {
      const flags = getFlags(r);
      if (typeof flags.noViolation === 'boolean') return flags.noViolation;
      return String(r?.summary?.failureTagTop || '') !== 'violation';
    };
    const isNoLiquidation = (r) => {
      const flags = getFlags(r);
      if (typeof flags.noLiquidation === 'boolean') return flags.noLiquidation;
      return String(r?.summary?.failureTagTop || '') !== 'liquidated';
    };

    const streakMax = (predicate) => {
      let current = 0;
      let best = 0;
      for (const r of runs) {
        if (predicate(r)) {
          current += 1;
          if (current > best) best = current;
        } else {
          current = 0;
        }
      }
      return best;
    };

    const bestNoViolationStreak = streakMax((r) => isNoViolation(r));
    const bestNoLiquidationStreak = streakMax((r) => isNoLiquidation(r));

    const sinceWeek = startOfWeek();
    const runsWeek = runs.filter((r) => r.finishedAt && new Date(r.finishedAt).getTime() >= sinceWeek.getTime());
    const bestWeekStability = {
      weekKey: dateKeyOf(sinceWeek),
      runs: runsWeek.length,
      noViolation: runsWeek.filter((r) => isNoViolation(r)).length,
      noLiquidation: runsWeek.filter((r) => isNoLiquidation(r)).length
    };

    const bestFinaleAttempt = finaleTemplateIds.size
      ? await prisma.contractAttempt.findFirst({
          where: {
            userId,
            status: 'FINISHED',
            templateId: { in: Array.from(finaleTemplateIds) }
          },
          orderBy: [{ score: 'desc' }, { finishedAt: 'desc' }],
          select: { id: true, runId: true, templateId: true, score: true, grade: true, finishedAt: true }
        })
      : null;
    const bestFinale = bestFinaleAttempt
      ? {
          attemptId: bestFinaleAttempt.id,
          runId: bestFinaleAttempt.runId,
          templateId: bestFinaleAttempt.templateId,
          templateName: templateById.get(String(bestFinaleAttempt.templateId))?.name || null,
          score: bestFinaleAttempt.score,
          grade: bestFinaleAttempt.grade,
          finishedAt: bestFinaleAttempt.finishedAt
        }
      : null;

    res.json({
      success: true,
      data: {
        bestWeekStability,
        bestNoViolationStreak,
        bestNoLiquidationStreak,
        styleMastery,
        careerExams,
        styleDistributionLast10,
        mistakeTop,
        bestFinale,
        recentRuns
      }
    });
  } catch (error) {
    console.error('获取职业档案失败:', error);
    res.status(500).json({ error: '获取职业档案失败' });
  }
});

router.get('/stats', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const since = startOfToday();

  try {
    const [runsTotal, runsTodayCount, recentRuns] = await Promise.all([
      prisma.run.count({ where: { userId, status: 'FINISHED' } }),
      prisma.run.count({ where: { userId, finishedAt: { gte: since } } }),
      prisma.run.findMany({
        where: { userId, status: 'FINISHED' },
        orderBy: { finishedAt: 'desc' },
        take: 30,
        select: { id: true, score: true, grade: true, finishedAt: true, summary: true }
      })
    ]);

    const getFlags = (r) => {
      const s = r?.summary && typeof r.summary === 'object' && !Array.isArray(r.summary) ? r.summary : {};
      const flags = s?.flags && typeof s.flags === 'object' && !Array.isArray(s.flags) ? s.flags : {};
      return flags;
    };
    const isNoLiquidation = (r) => {
      const flags = getFlags(r);
      if (typeof flags.noLiquidation === 'boolean') return flags.noLiquidation;
      return String(r?.summary?.failureTagTop || '') !== 'liquidated';
    };
    const isNoViolation = (r) => {
      const flags = getFlags(r);
      if (typeof flags.noViolation === 'boolean') return flags.noViolation;
      return String(r?.summary?.failureTagTop || '') !== 'violation';
    };
    const isLowFreq = (r) => {
      const flags = getFlags(r);
      if (typeof flags.lowFreq === 'boolean') return flags.lowFreq;
      return false;
    };
    const gradeRank = (g) => (g === 'S' ? 5 : g === 'A' ? 4 : g === 'B' ? 3 : g === 'C' ? 2 : g === 'D' ? 1 : 0);

    let streakNoLiquidation = 0;
    let streakNoViolation = 0;
    for (const run of recentRuns) {
      if (isNoLiquidation(run)) streakNoLiquidation += 1;
      else break;
    }
    for (const run of recentRuns) {
      if (isNoViolation(run)) streakNoViolation += 1;
      else break;
    }
    let streakA = 0;
    for (const run of recentRuns) {
      if (gradeRank(String(run.grade || '')) >= 4) streakA += 1;
      else break;
    }
    let streakLowFreq = 0;
    for (const run of recentRuns) {
      if (isLowFreq(run)) streakLowFreq += 1;
      else break;
    }

    res.json({
      success: true,
      data: {
        runsTotal,
        runsToday: runsTodayCount,
        streakNoLiquidation,
        streakNoViolation,
        streakA,
        streakLowFreq,
        lastRun: recentRuns[0] ? { id: recentRuns[0].id, grade: recentRuns[0].grade, score: recentRuns[0].score } : null
      }
    });
  } catch (error) {
    console.error('获取 Run 统计失败:', error);
    res.status(500).json({ error: '获取 Run 统计失败' });
  }
});

router.get('/:runId/replay', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) return res.status(404).json({ error: 'Run 不存在' });

    const attempts = await prisma.contractAttempt.findMany({
      where: { runId: run.id, userId },
      orderBy: { startedAt: 'asc' },
      select: {
        id: true,
        templateId: true,
        templateVersion: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        passed: true,
        score: true,
        grade: true,
        scoreBreakdown: true,
        runtimeSummary: true
      }
    });

    const startedAt = run.startedAt ? new Date(run.startedAt) : null;
    const finishedAt = run.finishedAt ? new Date(run.finishedAt) : null;
    const from = startedAt && Number.isFinite(startedAt.getTime()) ? startedAt : new Date(Date.now() - 6 * 60 * 60 * 1000);
    const to = finishedAt && Number.isFinite(finishedAt.getTime()) ? finishedAt : new Date();

    let trades = await prisma.tradeRecord.findMany({
      where: { userId, runId: run.id },
      orderBy: { createdAt: 'asc' },
      take: 300
    });
    if (trades.length === 0) {
      trades = await prisma.tradeRecord.findMany({
        where: { userId, runId: null, createdAt: { gte: from, lte: to } },
        orderBy: { createdAt: 'asc' },
        take: 300
      });
    }

    const violations = [];
    for (const a of attempts) {
      const rs = a.runtimeSummary && typeof a.runtimeSummary === 'object' && !Array.isArray(a.runtimeSummary)
        ? a.runtimeSummary
        : {};
      const list = Array.isArray(rs.violations) ? rs.violations : [];
      list.forEach((v) => violations.push({ attemptId: a.id, ...v }));
    }

    const timeline = [];
    for (const a of attempts) {
      const explain = a.scoreBreakdown?.explain || {};
      const pm = a.runtimeSummary?.postmortem;
      timeline.push({
        type: 'attempt',
        attemptId: a.id,
        templateId: a.templateId,
        status: a.status,
        score: a.score,
        grade: a.grade,
        startedAt: a.startedAt,
        finishedAt: a.finishedAt,
        explain,
        postmortem: pm || null
      });
    }
    trades.forEach((t) => {
      timeline.push({
        type: 'trade',
        at: t.createdAt,
        code: t.code,
        action: t.action,
        direction: t.direction,
        price: t.price,
        quantity: t.quantity,
        realizedPnl: t.realizedPnl
      });
    });

    timeline.sort((a, b) => {
      const ta = new Date(a.at || a.startedAt || 0).getTime();
      const tb = new Date(b.at || b.startedAt || 0).getTime();
      return ta - tb;
    });

    res.json({
      success: true,
      data: {
        run,
        summary: run.summary || null,
        attempts,
        trades,
        violations,
        timeline
      }
    });
  } catch (error) {
    console.error('获取 Run Replay 失败:', error);
    res.status(500).json({ error: '获取 Run Replay 失败' });
  }
});

router.get('/:runId/next-contract', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) {
      return res.status(404).json({ error: 'Run 不存在' });
    }
    if (run.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Run 已结束' });
    }

    const metadata = getMetadata(run);
    const existing = metadata?.nextContract;
    if (existing?.templateId) {
      const contractsData = loadContracts();
      const template = runEngine.getContractTemplate(contractsData, existing.templateId);
      if (template) {
        return res.json({
          success: true,
          data: {
            dealId: String(existing.dealId || ''),
            template,
            templateVersion: contractsData?.version || null
          }
        });
      }
    }

    const contractsData = loadContracts();
    const completedAttempts = Number.isFinite(Number(metadata?.progress?.completedAttempts))
      ? Math.max(0, Math.floor(Number(metadata.progress.completedAttempts)))
      : 0;
    const mode = metadata?.mode ? String(metadata.mode) : null;
    const stage = completedAttempts + 1;
    const kind = mode === 'beta'
      ? (stage === 3 ? 'EVENT' : 'CONTRACT')
      : 'CONTRACT';
    const attempts = await prisma.contractAttempt.findMany({
      where: { runId: run.id, userId },
      select: { templateId: true }
    });
    const excludeTemplateIds = attempts.map((a) => a.templateId);

    const picked = runEngine.pickNextContract({
      contractsData,
      tier: run.difficulty,
      kind,
      stage: mode === 'beta' ? stage : null,
      excludeStaged: mode !== 'beta',
      excludeTemplateIds
    });
    if (!picked) {
      return res.status(404).json({ error: '没有可用合同模板' });
    }

    const dealId = randomUUID();
    const nextMetadata = {
      ...metadata,
      nextContract: {
        dealId,
        templateId: String(picked.id),
        dealtAt: new Date().toISOString()
      }
    };

    await prisma.run.update({
      where: { id: run.id },
      data: { metadata: nextMetadata }
    });

    res.json({
      success: true,
      data: {
        dealId,
        template: picked,
        templateVersion: contractsData?.version || null
      }
    });
  } catch (error) {
    console.error('获取下一合同失败:', error);
    res.status(500).json({ error: '获取下一合同失败' });
  }
});

router.post('/:runId/next-choice', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;
  const { attemptId } = req.body || {};

  if (!attemptId) {
    return res.status(400).json({ error: 'attemptId 不能为空' });
  }

  try {
    const run = await prisma.run.findFirst({
      where: { id: runId, userId }
    });
    if (!run) {
      return res.status(404).json({ error: 'Run 不存在' });
    }
    if (run.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Run 已结束' });
    }

    const attempt = await prisma.contractAttempt.findFirst({
      where: { id: String(attemptId), runId: run.id, userId }
    });
    if (!attempt) {
      return res.status(404).json({ error: '合同尝试不存在' });
    }
    if (attempt.status !== 'FINISHED') {
      return res.status(400).json({ error: '合同尚未结算' });
    }

    const metadata = getMetadata(run);
    const existing = metadata?.nextChoice;
    if (existing?.dealId && Array.isArray(existing?.items)) {
      return res.json({ success: true, data: existing });
    }

    const cardsData = loadCards();
    const contractsData = loadContracts();
    const template = runEngine.getContractTemplate(contractsData, attempt.templateId);
    const contractTags = toTagArray(template?.recommendedTags);

    const ownedCards = await prisma.runCard.findMany({
      where: { runId: run.id, userId },
      select: { cardId: true, cardType: true, level: true }
    });

    const dealHistory = Array.isArray(metadata.choiceDealHistory) ? metadata.choiceDealHistory : [];
    const recentOfferedCardIds = dealHistory
      .slice(-2)
      .flatMap((d) => (Array.isArray(d?.cardIds) ? d.cardIds : []))
      .map((id) => String(id));

    const items = runEngine.generateChoice({
      cardsData,
      tier: run.difficulty,
      contractTags,
      ownedCards,
      recentOfferedCardIds
    });

    if (items.length === 0) {
      return res.status(404).json({ error: '没有可用卡牌候选' });
    }

    const dealId = randomUUID();
    const payload = {
      dealId,
      attemptId: String(attemptId),
      tier: run.difficulty,
      contractTags,
      items: items.map((item) => ({
        cardId: item.cardId,
        cardType: item.cardType,
        level: item.level,
        rarity: item.rarity
      })),
      dealtAt: new Date().toISOString()
    };

    const nextMetadata = {
      ...metadata,
      nextChoice: payload,
      choiceDealHistory: dealHistory
        .concat([{ dealId, cardIds: payload.items.map((i) => i.cardId), dealtAt: payload.dealtAt }])
        .slice(-10)
    };
    await prisma.run.update({
      where: { id: run.id },
      data: { metadata: nextMetadata }
    });

    res.json({ success: true, data: payload });
  } catch (error) {
    console.error('生成三选一失败:', error);
    res.status(500).json({ error: '生成三选一失败' });
  }
});

router.post('/:runId/tactic/execute', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { runId } = req.params;
  const { tacticId } = req.body || {};

  if (!tacticId) {
    return res.status(400).json({ error: 'tacticId 不能为空' });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const run = await tx.run.findFirst({
        where: { id: runId, userId }
      });
      if (!run) {
        const err = new Error('RUN_NOT_FOUND');
        err.statusCode = 404;
        throw err;
      }
      if (run.status !== 'RUNNING') {
        const err = new Error('RUN_FINISHED');
        err.statusCode = 400;
        throw err;
      }

      const attempt = await tx.contractAttempt.findFirst({
        where: { runId: run.id, userId, status: 'IN_PROGRESS' },
        orderBy: { startedAt: 'desc' }
      });
      if (!attempt) {
        const err = new Error('NO_ACTIVE_ATTEMPT');
        err.statusCode = 400;
        throw err;
      }

      const owned = await tx.runCard.findFirst({
        where: { runId: run.id, userId, cardId: String(tacticId), cardType: 'TACTIC' },
        select: { id: true, cardId: true }
      });
      if (!owned) {
        const err = new Error('TACTIC_NOT_OWNED');
        err.statusCode = 400;
        throw err;
      }

      return executeTacticWithIdempotency({
        req,
        userId,
        runId: run.id,
        tacticId,
        tx,
        exec: async () => {
          const positions = await tx.position.findMany({
            where: { userId, status: 'OPEN', runId: run.id }
          });

          const closed = [];
          for (const pos of positions) {
            const executePrice = await getLatestClosePrice(pos.code, tx);
            if (!executePrice) continue;

            const closeQty = String(tacticId) === 'tac_flatten_all'
              ? pos.quantity
              : Math.max(1, Math.floor(pos.quantity / 2));
            if (closeQty <= 0) continue;

            const releasedMargin = (pos.margin * closeQty) / pos.quantity;
            const realizedPnl = pos.direction === 'LONG'
              ? (executePrice - pos.avgPrice) * closeQty
              : (pos.avgPrice - executePrice) * closeQty;

            const order = await tx.order.create({
              data: {
                userId,
                runId: run.id,
                attemptId: pos.attemptId || null,
                code: pos.code,
                direction: pos.direction,
                action: 'CLOSE',
                type: 'MARKET',
                quantity: closeQty,
                leverage: pos.leverage,
                status: 'FILLED'
              }
            });

            const newQuantity = pos.quantity - closeQty;
            await tx.position.update({
              where: { id: pos.id },
              data: {
                quantity: newQuantity,
                margin: pos.margin - releasedMargin,
                unrealizedPnl: newQuantity === 0 ? 0 : pos.unrealizedPnl,
                status: newQuantity === 0 ? 'CLOSED' : 'OPEN'
              }
            });

            const user = await tx.user.findUnique({ where: { id: userId } });
            await tx.user.update({
              where: { id: userId },
              data: { money: (user.money || 0) + releasedMargin + realizedPnl }
            });

            await tx.tradeRecord.create({
              data: {
                userId,
                runId: run.id,
                attemptId: pos.attemptId || null,
                orderId: order.id,
                code: pos.code,
                direction: pos.direction,
                action: 'CLOSE',
                price: executePrice,
                quantity: closeQty,
                realizedPnl,
                fee: 0,
                slippage: 0,
                fundingFee: 0
              }
            });

            closed.push({
              code: pos.code,
              direction: pos.direction,
              quantity: closeQty,
              price: executePrice,
              orderId: order.id
            });
          }

          return { tacticId: String(tacticId), closed };
        }
      });
    });

    res.json({ success: true, replayed: result.replayed, data: result.data });
  } catch (error) {
    if (error.message === 'RUN_NOT_FOUND') return res.status(404).json({ error: 'Run 不存在' });
    if (error.message === 'RUN_FINISHED') return res.status(400).json({ error: 'Run 已结束' });
    if (error.message === 'NO_ACTIVE_ATTEMPT') return res.status(400).json({ error: '当前没有进行中的合同' });
    if (error.message === 'TACTIC_NOT_OWNED') return res.status(400).json({ error: '未拥有该战术卡' });
    console.error('执行战术失败:', error);
    res.status(500).json({ error: '执行战术失败' });
  }
});

module.exports = router;
