const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { requireAuth } = require('../middleware/auth');
const { getActiveRunContext } = require('../services/run-context');

function getSessionUserId(req) {
  return req.session?.userId;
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

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function toNumberOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function computeTrendDirection(closes) {
  const values = (closes || []).map((v) => Number(v)).filter((v) => Number.isFinite(v));
  if (values.length < 2) return null;
  const first = values[values.length - 1];
  const last = values[0];
  if (!Number.isFinite(first) || !Number.isFinite(last) || first <= 0 || last <= 0) return null;
  const change = (last - first) / first;
  if (Math.abs(change) < 0.0005) return null;
  return change > 0 ? 'LONG' : 'SHORT';
}

function computeTrendConfirmDirection(closes, n) {
  const values = (closes || []).map((v) => Number(v)).filter((v) => Number.isFinite(v));
  const need = Math.max(2, Math.floor(Number(n || 3)) + 1);
  if (values.length < need) return null;
  const chrono = values.slice(0, need).reverse();
  let dir = null;
  for (let i = 1; i < chrono.length; i += 1) {
    const prev = chrono[i - 1];
    const cur = chrono[i];
    if (!Number.isFinite(prev) || !Number.isFinite(cur) || prev <= 0 || cur <= 0) return null;
    const change = (cur - prev) / prev;
    if (Math.abs(change) < 0.0005) return null;
    const d = change > 0 ? 'LONG' : 'SHORT';
    if (!dir) dir = d;
    else if (dir !== d) return null;
  }
  return dir;
}

function computeVolatilityAverageRange(klines) {
  const rows = Array.isArray(klines) ? klines : [];
  if (rows.length < 2) return null;
  const ratios = rows
    .map((k) => {
      const high = Number(k.high);
      const low = Number(k.low);
      const close = Number(k.close);
      if (!Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close) || close <= 0) return null;
      return Math.max(0, (high - low) / close);
    })
    .filter((v) => v != null);
  if (ratios.length === 0) return null;
  const sum = ratios.reduce((a, b) => a + b, 0);
  return sum / ratios.length;
}

function buildRunConstraintError(code, violation) {
  const err = new Error(code);
  err.statusCode = 400;
  err._runViolation = violation || null;
  return err;
}

function normalizeJsonObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  return {};
}

async function mergeAttemptRuntimeSummary(tx, attemptId, patch) {
  if (!attemptId) return null;
  const row = await tx.contractAttempt.findUnique({
    where: { id: String(attemptId) },
    select: { runtimeSummary: true }
  });
  const current = normalizeJsonObject(row?.runtimeSummary);
  const next = patch(current);
  if (!next) return current;
  await tx.contractAttempt.update({
    where: { id: String(attemptId) },
    data: { runtimeSummary: next }
  });
  return next;
}

async function recordRunViolation(violation) {
  const attemptId = violation?.attemptId ? String(violation.attemptId) : null;
  if (!attemptId) return;

  const row = await prisma.contractAttempt.findUnique({
    where: { id: attemptId },
    select: { runtimeSummary: true }
  });
  if (!row) return;

  const current = row.runtimeSummary && typeof row.runtimeSummary === 'object' && !Array.isArray(row.runtimeSummary)
    ? row.runtimeSummary
    : {};
  const list = Array.isArray(current.violations) ? current.violations : [];
  const nextList = list.concat([violation]).slice(-30);

  await prisma.contractAttempt.update({
    where: { id: attemptId },
    data: { runtimeSummary: { ...current, violations: nextList } }
  });
}

async function placeOrderTx(tx, { userId, code, direction, action, type, price, quantity, leverage, stopLossPrice, takeProfitPrice }) {
  const parsedQuantity = Number(quantity);
  const parsedLeverage = Number(leverage || 10);
  const normalizedDirection = String(direction || '').toUpperCase();
  const normalizedAction = String(action || '').toUpperCase();
  const normalizedType = String(type || 'MARKET').toUpperCase();
  const parsedPrice = price ? Number(price) : null;
  const parsedStopLoss = toNumberOrNull(stopLossPrice);
  const parsedTakeProfit = toNumberOrNull(takeProfitPrice);

  if (!code || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
    const err = new Error('BAD_PARAMS');
    err.statusCode = 400;
    throw err;
  }
  if (!['LONG', 'SHORT'].includes(normalizedDirection)) {
    const err = new Error('BAD_DIRECTION');
    err.statusCode = 400;
    throw err;
  }
  if (!['OPEN', 'CLOSE'].includes(normalizedAction)) {
    const err = new Error('BAD_ACTION');
    err.statusCode = 400;
    throw err;
  }
  if (!['MARKET', 'LIMIT', 'STOP'].includes(normalizedType)) {
    const err = new Error('BAD_TYPE');
    err.statusCode = 400;
    throw err;
  }
  if (normalizedType !== 'MARKET' && (!parsedPrice || parsedPrice <= 0)) {
    const err = new Error('PRICE_REQUIRED_FOR_LIMIT_STOP');
    err.statusCode = 400;
    throw err;
  }
  if (!Number.isFinite(parsedLeverage) || parsedLeverage <= 0) {
    const err = new Error('BAD_LEVERAGE');
    err.statusCode = 400;
    throw err;
  }
  if (parsedStopLoss != null && parsedStopLoss <= 0) {
    const err = new Error('BAD_STOP_LOSS');
    err.statusCode = 400;
    throw err;
  }
  if (parsedTakeProfit != null && parsedTakeProfit <= 0) {
    const err = new Error('BAD_TAKE_PROFIT');
    err.statusCode = 400;
    throw err;
  }

  const runContext = await getActiveRunContext(tx, userId);
  const activeRunId = runContext?.run?.id ? String(runContext.run.id) : null;
  const activeAttemptId = runContext?.attempt?.id ? String(runContext.attempt.id) : null;
  const constraints = runContext?.constraints && typeof runContext.constraints === 'object' && !Array.isArray(runContext.constraints)
    ? runContext.constraints
    : null;
  const ownedCards = Array.isArray(runContext?.cards) ? runContext.cards : [];
  const hasTrendFilter = ownedCards.some((c) => String(c.cardId) === 'mod_trend_filter');
  const trendConfirmCard = ownedCards.find((c) => String(c.cardId) === 'mod_trend_confirm') || null;
  const trendConfirmLevel = trendConfirmCard ? clampInt(trendConfirmCard.level, 1, 9, 1) : 0;
  const hasOneShot = ownedCards.some((c) => String(c.cardId) === 'mod_one_shot');
  const hasVolatilityGuard = ownedCards.some((c) => String(c.cardId) === 'mod_volatility_guard');
  const breathCard = ownedCards.find((c) => String(c.cardId) === 'mod_breath') || null;
  const breathLevel = breathCard ? clampInt(breathCard.level, 1, 9, 1) : 0;

  const hasRunAttempt = Boolean(activeAttemptId);
  if (hasRunAttempt) {
    const violationBase = {
      attemptId: runContext?.attempt?.id,
      runId: runContext?.run?.id,
      at: new Date().toISOString(),
      request: {
        code,
        direction: normalizedDirection,
        action: normalizedAction,
        type: normalizedType,
        quantity: parsedQuantity,
        leverage: parsedLeverage,
        stopLossPrice: parsedStopLoss,
        takeProfitPrice: parsedTakeProfit
      }
    };

    const allowedOrderTypes = Array.isArray(constraints?.allowedOrderTypes)
      ? constraints.allowedOrderTypes.map((t) => String(t).toUpperCase())
      : null;
    if (allowedOrderTypes && allowedOrderTypes.length > 0 && !allowedOrderTypes.includes(normalizedType)) {
      throw buildRunConstraintError('RUN_ORDER_TYPE_NOT_ALLOWED', {
        ...violationBase,
        rule: 'allowedOrderTypes',
        allowedOrderTypes
      });
    }

    if (normalizedAction === 'OPEN') {
      if (hasOneShot && activeAttemptId) {
        const count = await tx.tradeRecord.count({
          where: {
            userId,
            attemptId: activeAttemptId,
            action: { in: ['OPEN', 'CLOSE', 'STOP_LOSS', 'TAKE_PROFIT', 'LIQUIDATE'] }
          }
        });
        if (count >= 2) {
          throw buildRunConstraintError('RUN_ONE_SHOT_LIMIT', {
            ...violationBase,
            rule: 'oneShotLimit',
            limit: 2,
            current: count
          });
        }
      }
      if (breathLevel > 0) {
        const attempt = runContext?.attempt;
        const runtime = normalizeJsonObject(attempt?.runtimeSummary);
        const cooldownUntil = runtime?.breathCooldownUntil ? new Date(String(runtime.breathCooldownUntil)) : null;
        const now = new Date();
        if (cooldownUntil && Number.isFinite(cooldownUntil.getTime()) && now.getTime() < cooldownUntil.getTime()) {
          throw buildRunConstraintError('RUN_BREATH_COOLDOWN', {
            ...violationBase,
            rule: 'breathCooldown',
            cooldownUntil: cooldownUntil.toISOString()
          });
        }

        const attemptStartedAt = attempt?.startedAt ? new Date(attempt.startedAt) : null;
        if (attemptStartedAt && Number.isFinite(attemptStartedAt.getTime())) {
          const recent = await tx.tradeRecord.findMany({
            where: {
              userId,
              OR: [
                { attemptId: attempt.id },
                { attemptId: null, createdAt: { gte: attemptStartedAt, lte: now } }
              ],
              action: { in: ['CLOSE', 'STOP_LOSS', 'TAKE_PROFIT', 'LIQUIDATE'] }
            },
            orderBy: { createdAt: 'desc' },
            take: 6,
            select: { realizedPnl: true, action: true }
          });

          let streak = 0;
          for (const item of recent) {
            const pnl = Number(item.realizedPnl || 0);
            if (pnl < 0) streak += 1;
            else break;
          }

          if (streak >= 2) {
            const durationMs = 60 * 1000 * breathLevel;
            const until = new Date(now.getTime() + durationMs);
            await mergeAttemptRuntimeSummary(tx, attempt.id, (current) => ({
              ...current,
              breathCooldownUntil: until.toISOString(),
              breathLossStreak: streak,
              breathTriggered: true,
              breathTriggeredAt: now.toISOString()
            }));

            throw buildRunConstraintError('RUN_BREATH_COOLDOWN', {
              ...violationBase,
              rule: 'breathCooldown',
              cooldownUntil: until.toISOString(),
              lossStreak: streak
            });
          }
        }
      }

      if (hasTrendFilter) {
        const latest = await tx.kline.findMany({
          where: { code },
          orderBy: { timestamp: 'desc' },
          take: 12,
          select: { close: true }
        });
        const dir = computeTrendDirection(latest.map((k) => k.close));
        if (dir && normalizedDirection !== dir) {
          throw buildRunConstraintError('RUN_TREND_FILTER', {
            ...violationBase,
            rule: 'trendFilter',
            allowedDirection: dir
          });
        }
      }

      if (trendConfirmLevel > 0) {
        const latest = await tx.kline.findMany({
          where: { code },
          orderBy: { timestamp: 'desc' },
          take: 8,
          select: { close: true }
        });
        const need = 2 + trendConfirmLevel;
        const dir = computeTrendConfirmDirection(latest.map((k) => k.close), need);
        if (!dir || normalizedDirection !== dir) {
          if (activeAttemptId) {
            await mergeAttemptRuntimeSummary(tx, activeAttemptId, (current) => ({
              ...current,
              trendConfirmMissed: true,
              trendConfirmNeed: need,
              trendConfirmDirection: dir || null,
              trendConfirmLastAt: new Date().toISOString()
            }));
          }
        }
      }

      const maxLeverage = constraints?.maxLeverage != null ? clampInt(constraints.maxLeverage, 1, 200, null) : null;
      let volatilityCap = null;
      let avgRange = null;
      if (hasVolatilityGuard) {
        const rows = await tx.kline.findMany({
          where: { code },
          orderBy: { timestamp: 'desc' },
          take: 24,
          select: { high: true, low: true, close: true }
        });
        avgRange = computeVolatilityAverageRange(rows);
        if (avgRange != null && avgRange > 0.01) {
          volatilityCap = 1;
          if (activeAttemptId) {
            await mergeAttemptRuntimeSummary(tx, activeAttemptId, (current) => {
              const existingSpike = current?.volatilitySpike && typeof current.volatilitySpike === 'object' && !Array.isArray(current.volatilitySpike)
                ? current.volatilitySpike
                : null;
              const nextSpike = existingSpike || { avgRange, cap: volatilityCap };
              const next = { ...current, volatilitySpike: nextSpike };
              if (parsedLeverage <= volatilityCap && current?.volatilityRespected !== true) {
                next.volatilityRespected = true;
              }
              return next;
            });
          }
        }
      }

      const effectiveMaxLeverage = maxLeverage != null && volatilityCap != null
        ? Math.min(maxLeverage, volatilityCap)
        : (volatilityCap != null ? volatilityCap : maxLeverage);

      if (avgRange != null && volatilityCap != null && effectiveMaxLeverage != null && parsedLeverage > effectiveMaxLeverage) {
        throw buildRunConstraintError('RUN_VOLATILITY_GUARD', {
          ...violationBase,
          rule: 'volatilityGuard',
          maxLeverage: effectiveMaxLeverage,
          avgRange
        });
      }

      if (effectiveMaxLeverage != null && parsedLeverage > effectiveMaxLeverage) {
        throw buildRunConstraintError('RUN_MAX_LEVERAGE', {
          ...violationBase,
          rule: 'maxLeverage',
          maxLeverage: effectiveMaxLeverage
        });
      }

      const maxQuantity = constraints?.maxQuantity != null ? clampInt(constraints.maxQuantity, 1, 999999, null) : null;
      if (maxQuantity != null && parsedQuantity > maxQuantity) {
        throw buildRunConstraintError('RUN_MAX_QUANTITY', {
          ...violationBase,
          rule: 'maxQuantity',
          maxQuantity
        });
      }

      if (constraints?.requiredStopLoss) {
        if (parsedStopLoss == null) {
          throw buildRunConstraintError('RUN_STOP_LOSS_REQUIRED', {
            ...violationBase,
            rule: 'requiredStopLoss'
          });
        }
      }

      const codePositions = await tx.position.findMany({
        where: {
          userId,
          code,
          status: 'OPEN',
          ...(activeAttemptId ? { attemptId: activeAttemptId } : {})
        },
        select: { direction: true, quantity: true }
      });
      const sameDirection = codePositions.find((p) => String(p.direction) === normalizedDirection) || null;
      const oppositeDirection = codePositions.find((p) => String(p.direction) !== normalizedDirection) || null;

      if (constraints?.forbidReverse && oppositeDirection) {
        throw buildRunConstraintError('RUN_REVERSE_FORBIDDEN', {
          ...violationBase,
          rule: 'forbidReverse'
        });
      }

      if (constraints?.forbidAddPosition && sameDirection) {
        throw buildRunConstraintError('RUN_ADD_POSITION_FORBIDDEN', {
          ...violationBase,
          rule: 'forbidAddPosition'
        });
      }

      if (sameDirection && constraints?.maxQuantity != null) {
        const maxTotal = clampInt(constraints.maxQuantity, 1, 999999, null);
        if (maxTotal != null && sameDirection.quantity + parsedQuantity > maxTotal) {
          throw buildRunConstraintError('RUN_MAX_QUANTITY', {
            ...violationBase,
            rule: 'maxQuantity',
            maxQuantity: maxTotal,
            currentQuantity: sameDirection.quantity
          });
        }
      }
    }
  }

  const user = await tx.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('USER_NOT_FOUND');

  const executePrice = await getLatestClosePrice(code, tx);
  if (!executePrice) throw new Error('NO_MARKET_PRICE');

  if (normalizedType !== 'MARKET') {
    if (normalizedAction === 'OPEN') {
      const requiredMargin = (parsedPrice * parsedQuantity) / parsedLeverage;
      if ((user.money || 0) < requiredMargin) throw new Error('INSUFFICIENT_FUNDS');

      await tx.user.update({
        where: { id: userId },
        data: { money: (user.money || 0) - requiredMargin }
      });
    } else {
      const position = await tx.position.findFirst({
        where: {
          userId,
          code,
          direction: normalizedDirection,
          status: 'OPEN',
          ...(activeAttemptId ? { attemptId: activeAttemptId } : {})
        }
      });
      if (!position || position.quantity < parsedQuantity) throw new Error('INSUFFICIENT_POSITION');
    }

    const order = await tx.order.create({
      data: {
        userId,
        runId: activeRunId,
        attemptId: activeAttemptId,
        code,
        direction: normalizedDirection,
        action: normalizedAction,
        type: normalizedType,
        price: parsedPrice,
        stopPrice: parsedStopLoss != null ? clampNumber(parsedStopLoss, 0, 999999999, null) : null,
        takeProfitPrice: parsedTakeProfit != null ? clampNumber(parsedTakeProfit, 0, 999999999, null) : null,
        quantity: parsedQuantity,
        leverage: parsedLeverage,
        status: 'PENDING'
      }
    });
    return { order, balance: user.money, executePrice: parsedPrice };
  }

  const slippageRate = (parsedQuantity / 10) * 0.0005;
  let actualPrice = executePrice;

  if (normalizedAction === 'OPEN') {
    if (normalizedDirection === 'LONG') actualPrice = executePrice * (1 + slippageRate);
    else actualPrice = executePrice * (1 - slippageRate);
  } else {
    if (normalizedDirection === 'LONG') actualPrice = executePrice * (1 - slippageRate);
    else actualPrice = executePrice * (1 + slippageRate);
  }

  const slippageAmount = Math.abs(actualPrice - executePrice) * parsedQuantity;

  if (normalizedAction === 'OPEN') {
    const requiredMargin = (actualPrice * parsedQuantity) / parsedLeverage;
    if ((user.money || 0) < requiredMargin) throw new Error('INSUFFICIENT_FUNDS');

    const order = await tx.order.create({
      data: {
        runId: activeRunId,
        attemptId: activeAttemptId,
        userId, code, direction: normalizedDirection, action: 'OPEN', type: 'MARKET',
        quantity: parsedQuantity, leverage: parsedLeverage, status: 'FILLED',
        stopPrice: parsedStopLoss != null ? clampNumber(parsedStopLoss, 0, 999999999, null) : null,
        takeProfitPrice: parsedTakeProfit != null ? clampNumber(parsedTakeProfit, 0, 999999999, null) : null
      }
    });

    const existing = await tx.position.findFirst({
      where: {
        userId,
        code,
        direction: normalizedDirection,
        status: 'OPEN',
        ...(activeAttemptId ? { attemptId: activeAttemptId } : {})
      }
    });

    const position = existing
      ? await tx.position.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + parsedQuantity,
          avgPrice: ((existing.avgPrice * existing.quantity) + (actualPrice * parsedQuantity)) / (existing.quantity + parsedQuantity),
          leverage: parsedLeverage,
          margin: existing.margin + requiredMargin,
            stopLossPrice: parsedStopLoss != null ? clampNumber(parsedStopLoss, 0, 999999999, null) : existing.stopLossPrice,
            takeProfitPrice: parsedTakeProfit != null ? clampNumber(parsedTakeProfit, 0, 999999999, null) : existing.takeProfitPrice,
          status: 'OPEN'
        }
      })
      : await tx.position.create({
        data: {
          runId: activeRunId,
          attemptId: activeAttemptId,
          userId, code, direction: normalizedDirection, quantity: parsedQuantity,
          avgPrice: actualPrice, leverage: parsedLeverage, margin: requiredMargin,
            unrealizedPnl: 0,
            stopLossPrice: parsedStopLoss != null ? clampNumber(parsedStopLoss, 0, 999999999, null) : null,
            takeProfitPrice: parsedTakeProfit != null ? clampNumber(parsedTakeProfit, 0, 999999999, null) : null,
            status: 'OPEN'
        }
      });

    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { money: (user.money || 0) - requiredMargin }
    });

    const record = await tx.tradeRecord.create({
      data: {
        runId: activeRunId,
        attemptId: activeAttemptId,
        userId, orderId: order.id, code, direction: normalizedDirection, action: 'OPEN',
        price: actualPrice, quantity: parsedQuantity, realizedPnl: 0, fee: 0, slippage: slippageAmount
      }
    });

    return { order, position, record, balance: updatedUser.money, executePrice: actualPrice };
  }

  const position = await tx.position.findFirst({
    where: {
      userId,
      code,
      direction: normalizedDirection,
      status: 'OPEN',
      ...(activeAttemptId ? { attemptId: activeAttemptId } : {})
    }
  });
  if (!position) throw new Error('NO_POSITION');
  if (position.quantity < parsedQuantity) throw new Error('INSUFFICIENT_POSITION');

  const releasedMargin = (position.margin * parsedQuantity) / position.quantity;
  const realizedPnl = normalizedDirection === 'LONG'
    ? (actualPrice - position.avgPrice) * parsedQuantity
    : (position.avgPrice - actualPrice) * parsedQuantity;

  const order = await tx.order.create({
    data: {
      runId: activeRunId,
      attemptId: activeAttemptId,
      userId, code, direction: normalizedDirection, action: 'CLOSE', type: 'MARKET',
      quantity: parsedQuantity, leverage: position.leverage, status: 'FILLED'
    }
  });

  const newQuantity = position.quantity - parsedQuantity;
  const updatedPosition = await tx.position.update({
    where: { id: position.id },
    data: {
      quantity: newQuantity,
      margin: position.margin - releasedMargin,
      unrealizedPnl: newQuantity === 0 ? 0 : position.unrealizedPnl,
      status: newQuantity === 0 ? 'CLOSED' : 'OPEN'
    }
  });

  const updatedUser = await tx.user.update({
    where: { id: userId },
    data: { money: (user.money || 0) + releasedMargin + realizedPnl }
  });

  const record = await tx.tradeRecord.create({
    data: {
      runId: activeRunId,
      attemptId: activeAttemptId,
      userId, orderId: order.id, code, direction: normalizedDirection, action: 'CLOSE',
      price: actualPrice, quantity: parsedQuantity, realizedPnl, fee: 0, slippage: slippageAmount
    }
  });

  if (breathLevel > 0 && activeAttemptId) {
    const now = new Date();
    const recent = await tx.tradeRecord.findMany({
      where: {
        userId,
        attemptId: activeAttemptId,
        action: { in: ['CLOSE', 'STOP_LOSS', 'TAKE_PROFIT', 'LIQUIDATE'] }
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { realizedPnl: true, action: true }
    });

    let streak = 0;
    for (const item of recent) {
      const pnl = Number(item.realizedPnl || 0);
      if (pnl < 0) streak += 1;
      else break;
    }

    if (streak >= 2) {
      const durationMs = 60 * 1000 * breathLevel;
      const until = new Date(now.getTime() + durationMs);
      await mergeAttemptRuntimeSummary(tx, activeAttemptId, (current) => ({
        ...current,
        breathCooldownUntil: until.toISOString(),
        breathLossStreak: streak,
        breathTriggered: true,
        breathTriggeredAt: now.toISOString()
      }));
    } else {
      await mergeAttemptRuntimeSummary(tx, activeAttemptId, (current) => ({
        ...current,
        breathLossStreak: streak
      }));
    }
  }

  return { order, position: updatedPosition, record, balance: updatedUser.money, executePrice: actualPrice, realizedPnl };
}

async function placeOrder(options) {
  return prisma.$transaction(async (tx) => placeOrderTx(tx, options));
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

async function placeOrderWithIdempotency(req, orderParams) {
  const userId = getSessionUserId(req);
  const requestId = String(req.get('x-idempotency-key') || req.body?.requestId || '').trim() || null;
  if (!requestId) {
    const data = await placeOrder(orderParams);
    return { replayed: false, data: normalizeForJson(data) };
  }

  const scope = 'trading.order';

  return prisma.$transaction(async (tx) => {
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

    const data = await placeOrderTx(tx, orderParams);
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
  });
}

/**
 * GET /api/trading/orders/pending - 获取当前挂单
 */
router.get('/orders/pending', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  try {
    const orders = await prisma.order.findMany({
      where: { userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('获取挂单失败:', error);
    res.status(500).json({ error: '获取挂单失败' });
  }
});

/**
 * DELETE /api/trading/orders/:id - 撤销挂单
 */
router.delete('/orders/:id', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { id } = req.params;
  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: { id, userId } });
      if (!order) {
        throw new Error('ORDER_NOT_FOUND');
      }

      if (order.status === 'CANCELED') {
        return;
      }

      if (order.status !== 'PENDING') {
        throw new Error('ORDER_NOT_FOUND');
      }

      const updated = await tx.order.updateMany({
        where: { id, userId, status: 'PENDING' },
        data: { status: 'CANCELED' }
      });

      if (updated.count === 0) {
        return;
      }

      if (order.action === 'OPEN') {
        const requiredMargin = (order.price * order.quantity) / order.leverage;
        await tx.user.update({
          where: { id: userId },
          data: { money: { increment: requiredMargin } }
        });
      }
    });
    res.json({ success: true });
  } catch (error) {
    if (error.message === 'ORDER_NOT_FOUND') return res.status(404).json({ error: '挂单不存在或已处理' });
    console.error('撤单失败:', error);
    res.status(500).json({ error: '撤单失败' });
  }
});

/**
 * GET /api/trading/positions - 获取持仓
 */
router.get('/positions', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);

  try {
    const positions = await prisma.position.findMany({
      where: {
        userId,
        status: 'OPEN'
      }
    });

    const priceMap = {};
    const enriched = [];

    for (const pos of positions) {
      if (!priceMap[pos.code]) {
        priceMap[pos.code] = await getLatestClosePrice(pos.code);
      }
      const lastPrice = priceMap[pos.code];
      const unrealizedPnl = lastPrice
        ? (pos.direction === 'LONG'
          ? (lastPrice - pos.avgPrice) * pos.quantity
          : (pos.avgPrice - lastPrice) * pos.quantity)
        : pos.unrealizedPnl;

      enriched.push({
        id: pos.id,
        code: pos.code,
        direction: pos.direction,
        quantity: pos.quantity,
        avgPrice: pos.avgPrice,
        leverage: pos.leverage,
        margin: pos.margin,
        lastPrice: lastPrice || null,
        unrealizedPnl,
        status: pos.status,
        createdAt: pos.createdAt
      });
    }

    await prisma.$transaction(
      enriched
        .filter(item => Number.isFinite(item.unrealizedPnl))
        .map(item => prisma.position.update({
          where: { id: item.id },
          data: { unrealizedPnl: item.unrealizedPnl }
        }))
    );

    res.json({ success: true, data: enriched });
  } catch (error) {
    console.error('获取持仓失败:', error);
    res.status(500).json({ error: '获取持仓失败' });
  }
});

/**
 * POST /api/trading/order - 下单（市价撮合）
 */
router.post('/order', requireAuth, async (req, res) => {
  const { code, direction, action, type, price, quantity, leverage, stopLossPrice, takeProfitPrice } = req.body || {};
  const userId = getSessionUserId(req);

  try {
    const result = await placeOrderWithIdempotency(req, {
      userId,
      code,
      direction,
      action,
      type,
      price,
      quantity,
      leverage,
      stopLossPrice,
      takeProfitPrice
    });

    res.json({ success: true, replayed: result.replayed, data: result.data });
  } catch (error) {
    if (error?._runViolation) {
      try {
        await recordRunViolation(error._runViolation);
      } catch (_e) {}
    }
    if (error.message === 'BAD_PARAMS') return res.status(400).json({ error: '参数错误' });
    if (error.message === 'BAD_DIRECTION') return res.status(400).json({ error: '方向错误' });
    if (error.message === 'BAD_ACTION') return res.status(400).json({ error: '动作错误' });
    if (error.message === 'BAD_TYPE') return res.status(400).json({ error: '订单类型错误' });
    if (error.message === 'PRICE_REQUIRED_FOR_LIMIT_STOP') return res.status(400).json({ error: '限价/止损单必须提供触发价格' });
    if (error.message === 'BAD_LEVERAGE') return res.status(400).json({ error: '杠杆错误' });
    if (error.message === 'BAD_STOP_LOSS') return res.status(400).json({ error: '止损价错误' });
    if (error.message === 'BAD_TAKE_PROFIT') return res.status(400).json({ error: '止盈价错误' });
    if (error.message === 'RUN_ORDER_TYPE_NOT_ALLOWED') return res.status(400).json({ error: 'Run 合同限制：订单类型不允许' });
    if (error.message === 'RUN_MAX_LEVERAGE') return res.status(400).json({ error: 'Run 合同限制：杠杆超上限' });
    if (error.message === 'RUN_MAX_QUANTITY') return res.status(400).json({ error: 'Run 合同限制：手数超上限' });
    if (error.message === 'RUN_STOP_LOSS_REQUIRED') return res.status(400).json({ error: 'Run 合同限制：开仓必须设止损' });
    if (error.message === 'RUN_ADD_POSITION_FORBIDDEN') return res.status(400).json({ error: 'Run 合同限制：禁止加仓' });
    if (error.message === 'RUN_REVERSE_FORBIDDEN') return res.status(400).json({ error: 'Run 合同限制：禁止反手' });
    if (error.message === 'RUN_TREND_FILTER') return res.status(400).json({ error: 'Run 合同限制：趋势过滤限制方向' });
    if (error.message === 'RUN_TREND_CONFIRM') return res.status(400).json({ error: 'Run 合同限制：趋势未确认' });
    if (error.message === 'RUN_VOLATILITY_GUARD') return res.status(400).json({ error: 'Run 合同限制：波动过高，已锁杠杆' });
    if (error.message === 'RUN_BREATH_COOLDOWN') return res.status(400).json({ error: 'Run 合同限制：冷静期内禁止下单' });
    if (error.message === 'RUN_ONE_SHOT_LIMIT') return res.status(400).json({ error: 'Run 合同限制：只做一枪（本关交易次数已达上限）' });
    if (error.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: '用户不存在' });
    }
    if (error.message === 'NO_MARKET_PRICE') {
      return res.status(400).json({ error: '暂无行情数据' });
    }
    if (error.message === 'INSUFFICIENT_FUNDS') {
      return res.status(400).json({ error: '资金不足' });
    }
    if (error.message === 'NO_POSITION') {
      return res.status(400).json({ error: '没有可平仓的持仓' });
    }
    if (error.message === 'INSUFFICIENT_POSITION') {
      return res.status(400).json({ error: '持仓数量不足' });
    }
    console.error('下单失败:', error);
    res.status(500).json({ error: '下单失败' });
  }
});

/**
 * POST /api/trading/buy - 买入（兼容接口：开多）
 */
router.post('/buy', requireAuth, async (req, res) => {
  const { code, volume, leverage } = req.body || {};
  const userId = getSessionUserId(req);
  try {
    const result = await placeOrderWithIdempotency(req, {
      userId,
      code,
      direction: 'LONG',
      action: 'OPEN',
      quantity: Number(volume),
      leverage
    });
    res.json({ success: true, replayed: result.replayed, data: result.data });
  } catch (error) {
    if (error.message === 'BAD_PARAMS') return res.status(400).json({ error: '参数错误' });
    if (error.message === 'NO_MARKET_PRICE') return res.status(400).json({ error: '暂无行情数据' });
    if (error.message === 'INSUFFICIENT_FUNDS') return res.status(400).json({ error: '资金不足' });
    console.error('买入失败:', error);
    res.status(500).json({ error: '买入失败' });
  }
});

/**
 * POST /api/trading/sell - 卖出（兼容接口：平多）
 */
router.post('/sell', requireAuth, async (req, res) => {
  const { code, volume } = req.body || {};
  const userId = getSessionUserId(req);
  try {
    const result = await placeOrderWithIdempotency(req, {
      userId,
      code,
      direction: 'LONG',
      action: 'CLOSE',
      quantity: Number(volume)
    });
    res.json({ success: true, replayed: result.replayed, data: result.data });
  } catch (error) {
    if (error.message === 'BAD_PARAMS') return res.status(400).json({ error: '参数错误' });
    if (error.message === 'NO_MARKET_PRICE') return res.status(400).json({ error: '暂无行情数据' });
    if (error.message === 'NO_POSITION') return res.status(400).json({ error: '没有可平仓的持仓' });
    if (error.message === 'INSUFFICIENT_POSITION') return res.status(400).json({ error: '持仓数量不足' });
    console.error('卖出失败:', error);
    res.status(500).json({ error: '卖出失败' });
  }
});

router.get('/price/:code', async (req, res) => {
  const code = req.params.code;
  const price = await getLatestClosePrice(code);
  if (!price) {
    return res.status(404).json({ error: '暂无行情数据' });
  }
  res.json({ success: true, data: { code, price } });
});

router.get('/prices', async (req, res) => {
  const latest = await prisma.kline.findMany({
    orderBy: { timestamp: 'desc' },
    take: 500
  });
  const prices = {};
  for (const k of latest) {
    if (!prices[k.code] && Number.isFinite(k.close) && k.close > 0) {
      prices[k.code] = k.close;
    }
  }
  res.json({ success: true, data: prices });
});

module.exports = router;
