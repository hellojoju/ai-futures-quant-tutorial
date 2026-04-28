function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeTags(tags) {
  return new Set(asArray(tags).map((t) => String(t)));
}

function pickWeighted(items) {
  if (items.length === 0) return null;
  const weights = items.map((item) => Math.max(0, Number(item.weight || 0)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    return items[Math.floor(Math.random() * items.length)];
  }
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function getContractTemplate(contractsData, templateId) {
  const templates = asArray(contractsData?.templates);
  return templates.find((t) => String(t?.id) === String(templateId)) || null;
}

function buildContractPool({ contractsData, tier, kind, stage, drama, excludeStaged, excludeTemplateIds }) {
  const templates = asArray(contractsData?.templates);
  const exclude = new Set(asArray(excludeTemplateIds).map((id) => String(id)));
  const pool = templates
    .filter((t) => String(t?.tier) === String(tier))
    .filter((t) => (kind ? String(t?.kind || 'CONTRACT') === String(kind) : true))
    .filter((t) => (stage != null ? Number(t?.stage) === Number(stage) : true))
    .filter((t) => (drama ? String(t?.drama || '') === String(drama) : true))
    .filter((t) => (excludeStaged ? t?.stage == null : true))
    .filter((t) => !exclude.has(String(t?.id)))
    .map((t) => ({
      template: t,
      weight: Number.isFinite(Number(t?.weight)) ? Number(t.weight) : 1
    }));

  return pool;
}

function pickNextContract({ contractsData, tier, kind, stage, drama, excludeStaged, excludeTemplateIds }) {
  const pool = buildContractPool({ contractsData, tier, kind, stage, drama, excludeStaged, excludeTemplateIds });
  const picked = pickWeighted(pool);
  if (picked) return picked.template;

  const fallbackPool = buildContractPool({ contractsData, tier, kind, stage, drama, excludeStaged, excludeTemplateIds: [] });
  const fallback = pickWeighted(fallbackPool);
  return fallback ? fallback.template : null;
}

function buildCardCandidates({ cardsData, tier, contractTags, ownedById, ownedExclusiveGroups, recentOffered }) {
  const cards = asArray(cardsData?.cards);
  const tags = normalizeTags(contractTags);
  const result = [];

  for (const card of cards) {
    const cardId = String(card?.id || '');
    const cardType = String(card?.type || '');
    if (!cardId || !cardType) continue;

    const maxLevel = Math.max(1, Math.floor(Number(card?.maxLevel || 1)));
    const ownedLevel = ownedById.get(cardId) || 0;
    if (ownedLevel >= maxLevel) continue;

    if (ownedLevel === 0 && recentOffered?.has(cardId)) continue;

    const group = card?.exclusiveGroup ? String(card.exclusiveGroup) : null;
    if (group && ownedExclusiveGroups?.has(group) && ownedLevel === 0) continue;

    const baseWeight = Number.isFinite(Number(card?.weightByTier?.[tier]))
      ? Number(card.weightByTier[tier])
      : (Number.isFinite(Number(card?.weight)) ? Number(card.weight) : 1);

    const cardTags = normalizeTags(card?.tags);
    const matched = Array.from(tags).some((t) => cardTags.has(t));
    const weight = Math.max(0.01, baseWeight * (matched ? 2 : 1));

    result.push({
      cardId,
      cardType,
      level: ownedLevel > 0 ? ownedLevel + 1 : 1,
      weight,
      rarity: String(card?.rarity || 'C'),
      exclusiveGroup: group,
      uniquePerRun: Boolean(card?.uniquePerRun),
      maxLevel
    });
  }

  return result;
}

function generateChoice({ cardsData, tier, contractTags, ownedCards, recentOfferedCardIds }) {
  const ownedById = new Map();
  const ownedExclusiveGroups = new Set();
  const rarityCounts = { C: 0, U: 0, R: 0 };

  const defs = asArray(cardsData?.cards);
  const defById = new Map(defs.map((c) => [String(c?.id), c]));

  for (const item of asArray(ownedCards)) {
    const id = String(item?.cardId || '');
    if (!id) continue;
    const level = Math.max(1, Math.floor(Number(item?.level || 1)));
    ownedById.set(id, level);

    const def = defById.get(id);
    const group = def?.exclusiveGroup ? String(def.exclusiveGroup) : null;
    if (group) ownedExclusiveGroups.add(group);
    const rarity = String(def?.rarity || 'C');
    if (rarityCounts[rarity] != null) rarityCounts[rarity] += 1;
  }

  const ownedCore = asArray(ownedCards).find((c) => String(c?.cardType) === 'CORE') || null;
  const contractTagsSet = normalizeTags(contractTags);

  const recentOffered = new Set(asArray(recentOfferedCardIds).map((id) => String(id)));
  const candidates = buildCardCandidates({
    cardsData,
    tier,
    contractTags: Array.from(contractTagsSet),
    ownedById,
    ownedExclusiveGroups,
    recentOffered
  });

  const allowCore = !ownedCore;
  const allowCoreUpgrade = Boolean(ownedCore);
  const ownedCoreId = ownedCore ? String(ownedCore.cardId) : null;

  const rarityCap = { R: 1, U: 2 };
  const pool = candidates.filter((c) => {
    if (c.level === 1) {
      if (c.rarity === 'R' && rarityCounts.R >= rarityCap.R) return false;
      if (c.rarity === 'U' && rarityCounts.U >= rarityCap.U) return false;
    }
    if (c.cardType === 'CORE') {
      if (allowCore) return true;
      if (allowCoreUpgrade && ownedCoreId && c.cardId === ownedCoreId) return true;
      return false;
    }
    return c.cardType === 'MODULE' || c.cardType === 'TACTIC';
  });

  const picked = [];
  const usedIds = new Set();

  if (allowCore) {
    const corePool = pool.filter((c) => c.cardType === 'CORE');
    const first = pickWeighted(corePool);
    if (first) {
      picked.push(first);
      usedIds.add(first.cardId);
    }
  }

  while (picked.length < 3) {
    const remain = pool.filter((c) => !usedIds.has(c.cardId));
    if (remain.length === 0) break;
    const next = pickWeighted(remain);
    if (!next) break;
    picked.push(next);
    usedIds.add(next.cardId);
  }

  return picked.slice(0, 3);
}

function normalizeScoreBreakdown(input) {
  const src = input && typeof input === 'object' ? input : {};
  const objective = clampNumber(src.objective, 0, 100, 0);
  const risk = clampNumber(src.risk, 0, 100, 0);
  const execution = clampNumber(src.execution, 0, 100, 0);
  const buildFit = clampNumber(src.buildFit, 0, 100, 0);
  const violations = clampNumber(src.violations, 0, 100, 0);
  const total = clampNumber(src.total, 0, 100, Math.round(objective + risk + execution + buildFit - violations));

  const explain = src.explain && typeof src.explain === 'object' ? src.explain : {};
  const normalizedExplain = {
    maxDrawdown: clampNumber(explain.maxDrawdown, -999999, 999999, 0),
    trades: clampNumber(explain.trades, 0, 999999, 0),
    hadStopLoss: explain.hadStopLoss == null ? null : Boolean(explain.hadStopLoss),
    liquidated: explain.liquidated == null ? null : Boolean(explain.liquidated),
    pnl: clampNumber(explain.pnl, -999999999, 999999999, 0),
    drawdownApprox: clampNumber(explain.drawdownApprox, 0, 999999999, 0),
    violationsCount: clampNumber(explain.violationsCount, 0, 999999, 0),
    notes: asArray(explain.notes).map((v) => String(v)).slice(0, 12)
  };

  return {
    objective,
    risk,
    execution,
    buildFit,
    violations,
    total,
    explain: normalizedExplain
  };
}

function toObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  return {};
}

function computeStyleScores({ template, explain, cards, violations, runtimeSummary }) {
  const e = explain && typeof explain === 'object' ? explain : {};
  const trades = Number.isFinite(Number(e.trades)) ? Number(e.trades) : 0;
  const hadStopLoss = Boolean(e.hadStopLoss);
  const liquidated = Boolean(e.liquidated);
  const drawdownApprox = Number.isFinite(Number(e.drawdownApprox)) ? Number(e.drawdownApprox) : 0;
  const violationsCount = Number.isFinite(Number(e.violationsCount))
    ? Number(e.violationsCount)
    : (Array.isArray(violations) ? violations.length : 0);

  const objective = toObject(template?.objective);
  const maxDrawdown = Number.isFinite(Number(objective.maxDrawdown)) ? Number(objective.maxDrawdown) : 0;
  const ddRatio = maxDrawdown > 0 ? drawdownApprox / maxDrawdown : 0;

  const cardsIds = new Set(asArray(cards).map((c) => String(c?.cardId)));
  const rt = runtimeSummary && typeof runtimeSummary === 'object' ? runtimeSummary : {};
  const breathLossStreak = Number.isFinite(Number(rt.breathLossStreak)) ? Number(rt.breathLossStreak) : 0;

  const scores = {
    discipline: 50,
    trend: 50,
    precision: 50,
    volatility: 50,
    recovery: 50
  };

  scores.discipline += hadStopLoss ? 10 : -12;
  scores.discipline += violationsCount > 0 ? -18 : 6;
  scores.discipline += liquidated ? -25 : 4;
  scores.discipline += trades > 6 ? -8 : (trades > 0 ? 4 : -6);

  scores.trend += cardsIds.has('mod_trend_filter') || cardsIds.has('core_trend') ? 8 : 0;
  scores.trend += liquidated ? -10 : 2;
  scores.trend += ddRatio > 1 ? -12 : 4;

  scores.precision += cardsIds.has('mod_fee_awareness') ? 4 : 0;
  scores.precision += trades > 2 ? -18 : (trades > 0 ? 10 : -6);

  scores.volatility += cardsIds.has('mod_volatility_guard') ? 10 : 0;
  scores.volatility += ddRatio > 1 ? -18 : 6;
  scores.volatility += liquidated ? -25 : 3;

  scores.recovery += cardsIds.has('mod_breath') ? 10 : 0;
  scores.recovery += breathLossStreak >= 2 ? 10 : 0;
  scores.recovery += liquidated ? -18 : 4;

  const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
  Object.keys(scores).forEach((k) => { scores[k] = clamp(scores[k]); });

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const primaryStyleId = sorted[0]?.[0] || 'discipline';

  const drama = template?.drama ? String(template.drama) : null;
  const volatilitySpike = rt?.volatilitySpike && typeof rt.volatilitySpike === 'object' && !Array.isArray(rt.volatilitySpike)
    ? rt.volatilitySpike
    : null;
  const breathTriggered = rt?.breathTriggered === true;
  const violationsList = Array.isArray(rt.violations) ? rt.violations : [];
  const breathCooldownViolations = violationsList.filter((v) => String(v?.rule || '') === 'breathCooldown').length;
  const breathRespected = breathTriggered && breathCooldownViolations === 0;
  const styleEvidence = {
    drama,
    trades,
    hadStopLoss,
    liquidated,
    violationsCount,
    drawdownRatio: maxDrawdown > 0 ? drawdownApprox / maxDrawdown : null,
    breathLossStreak,
    breathTriggered,
    breathRespected,
    volatilitySpike: Boolean(volatilitySpike),
    volatilityRespected: rt?.volatilityRespected === true
  };

  return { primaryStyleId, styleScores: scores, styleEvidence };
}

function pickFailureTag({ explain, violations, runtimeSummary }) {
  const e = explain && typeof explain === 'object' ? explain : {};
  const trades = Number.isFinite(Number(e.trades)) ? Number(e.trades) : 0;
  const hadStopLoss = Boolean(e.hadStopLoss);
  const liquidated = Boolean(e.liquidated);
  const drawdownApprox = Number.isFinite(Number(e.drawdownApprox)) ? Number(e.drawdownApprox) : 0;
  const violationsCount = Number.isFinite(Number(e.violationsCount))
    ? Number(e.violationsCount)
    : (Array.isArray(violations) ? violations.length : 0);
  const rt = runtimeSummary && typeof runtimeSummary === 'object' ? runtimeSummary : {};
  const breathLossStreak = Number.isFinite(Number(rt.breathLossStreak)) ? Number(rt.breathLossStreak) : 0;

  if (liquidated) return 'liquidated';
  if (violationsCount > 0) return 'violation';
  if (trades <= 0) return 'no_trade';
  if (!hadStopLoss) return 'no_stoploss';
  if (drawdownApprox > 0 && Number.isFinite(drawdownApprox) && drawdownApprox >= 999999) return 'drawdown';
  if (trades > 6) return 'overtrade';
  if (breathLossStreak >= 2) return 'tilt';
  return 'execution';
}

function pickNextHook({ primaryStyleId, failureTag }) {
  if (failureTag === 'overtrade') return '下局挑战：两笔以内完成目标。';
  if (failureTag === 'violation') return '下局挑战：无违规通关。';
  if (failureTag === 'no_stoploss') return '下局挑战：每次开仓先设止损。';
  if (failureTag === 'liquidated') return '下局挑战：全程不强平（宁可少赚）。';
  if (failureTag === 'no_trade') return '下局挑战：至少完成 1 次有效交易。';
  if (primaryStyleId === 'trend') return '下局挑战：只做顺势方向，不逆势开仓。';
  if (primaryStyleId === 'recovery') return '下局挑战：连续亏损后主动收手一次。';
  if (primaryStyleId === 'volatility') return '下局挑战：波动升高先减仓/降杠杆。';
  return '下局挑战：把你的打法守住一整关。';
}

function computeAttemptResult({ template, explain, cards, runtimeSummary }) {
  const e = explain && typeof explain === 'object' ? explain : {};
  const objective = template?.objective && typeof template.objective === 'object' ? template.objective : {};
  const maxDrawdown = Number.isFinite(Number(objective.maxDrawdown)) ? Number(objective.maxDrawdown) : 0;
  const targetPnl = Number.isFinite(Number(objective.targetPnl)) ? Number(objective.targetPnl) : 0;
  const type = String(objective.type || 'survive');
  const drama = template?.drama ? String(template.drama) : '';
  const rt = runtimeSummary && typeof runtimeSummary === 'object' && !Array.isArray(runtimeSummary) ? runtimeSummary : {};
  const violationsList = Array.isArray(rt.violations) ? rt.violations : [];
  const breathCooldownViolations = violationsList.filter((v) => String(v?.rule || '') === 'breathCooldown').length;
  const breathTriggered = rt?.breathTriggered === true;
  const breathRespected = breathTriggered && breathCooldownViolations === 0;

  const pnl = Number.isFinite(Number(e.pnl)) ? Number(e.pnl) : 0;
  const drawdownApprox = Number.isFinite(Number(e.drawdownApprox)) ? Number(e.drawdownApprox) : 0;
  const trades = Number.isFinite(Number(e.trades)) ? Number(e.trades) : 0;
  const liquidated = Boolean(e.liquidated);
  const hadStopLoss = Boolean(e.hadStopLoss);
  const violationsCount = Number.isFinite(Number(e.violationsCount)) ? Number(e.violationsCount) : 0;

  const objectiveOk = (() => {
    if (liquidated) return false;
    if (maxDrawdown > 0 && drawdownApprox > maxDrawdown) return false;
    if (type === 'pnl' && pnl < targetPnl) return false;
    if (type === 'survive' && trades <= 0) return false;
    return true;
  })();

  const objectiveScore = objectiveOk ? (type === 'event' ? 35 : 50) : 0;
  const riskScore = (() => {
    if (liquidated) return 0;
    if (maxDrawdown <= 0) return hadStopLoss ? 25 : 20;
    if (drawdownApprox > maxDrawdown) return 0;
    const ratio = maxDrawdown === 0 ? 0 : drawdownApprox / maxDrawdown;
    const base = Math.round(25 * (1 - Math.min(1, Math.max(0, ratio))));
    if (drama === 'finale' && maxDrawdown > 0 && drawdownApprox > maxDrawdown * 0.8) return 0;
    const bonus = hadStopLoss ? 5 : 0;
    const finaleBonus = drama === 'finale' && maxDrawdown > 0 && drawdownApprox < maxDrawdown * 0.4 && hadStopLoss ? 2 : 0;
    const shockVolBonus = drama === 'shock' && rt?.volatilityRespected === true ? 2 : 0;
    return Math.min(25, base + bonus + finaleBonus + shockVolBonus);
  })();

  const executionScore = (() => {
    const ids = new Set(asArray(cards).map((c) => String(c?.cardId)));
    const trendConfirmMissed = rt?.trendConfirmMissed === true;
    let base = 0;
    if (drama === 'temptation') {
      if (trades <= 0) base = 0;
      else if (trades <= 2) base = 8;
      else if (trades <= 6) base = 9;
      else base = 4;
    } else if (drama === 'shock') {
      if (type === 'event' && trades === 0) base = 6;
      else if (trades <= 0) base = 0;
      else if (trades <= 2) base = 9;
      else if (trades <= 6) base = 8;
      else base = 5;
    } else if (drama === 'finale') {
      if (trades <= 0) base = 0;
      else if (trades <= 2) base = 10;
      else if (trades <= 6) base = 8;
      else base = 5;
    } else {
      if (trades <= 0) base = 0;
      else if (trades <= 2) base = 8;
      else if (trades <= 6) base = 10;
      else base = 7;
    }

    if (ids.has('mod_trend_confirm') && trendConfirmMissed) {
      base = Math.max(0, base - 4);
    }

    return base;
  })();

  const buildFitScore = (() => {
    const items = Array.isArray(cards) ? cards : [];
    const ids = new Set(items.map((c) => String(c?.cardId)));
    let score = 3;

    if (ids.has('core_guardrail') || ids.has('mod_hard_stop')) {
      score += hadStopLoss ? 2 : -2;
    }
    if (ids.has('core_trend') || ids.has('mod_trend_filter')) {
      score += pnl > 0 ? 2 : -1;
    }
    if (ids.has('mod_fee_awareness')) {
      score += trades > 6 ? -2 : 0;
    }
    if (ids.has('mod_one_shot')) {
      score += trades > 2 ? -4 : 2;
    }
    if (ids.has('mod_patience_reward')) {
      score += trades > 0 && trades <= 2 && objectiveOk ? 2 : 0;
    }
    if (ids.has('mod_trend_confirm') && rt?.trendConfirmMissed === true) {
      score -= 2;
    }
    if (drama === 'temptation' && maxDrawdown > 0 && pnl > 0 && drawdownApprox > maxDrawdown * 0.6) {
      score -= 2;
    }
    if (drama === 'shock' && rt?.volatilityRespected === true) {
      score += 1;
    }
    if (drama === 'shock' && breathTriggered) {
      score += 1;
    }
    if (drama === 'shock' && breathRespected && Number(rt?.breathLossStreak || 0) >= 2) {
      score += 1;
    }

    return clampNumber(score, 0, 15, 3);
  })();

  const violationsPenalty = (() => {
    if (drama === 'finale') return clampNumber(violationsCount * 15, 0, 50, 0);
    if (drama === 'temptation') return clampNumber(violationsCount * 12, 0, 45, 0);
    if (drama === 'shock') return clampNumber(violationsCount * 12, 0, 45, 0);
    return clampNumber(violationsCount * 10, 0, 40, 0);
  })();
  const total = clampNumber(objectiveScore + riskScore + executionScore + buildFitScore - violationsPenalty, 0, 100, 0);
  const grade = total >= 95 ? 'S' : total >= 85 ? 'A' : total >= 70 ? 'B' : total >= 55 ? 'C' : 'D';

  return {
    passed: objectiveOk,
    score: total,
    grade,
    scoreBreakdown: {
      objective: objectiveScore,
      risk: riskScore,
      execution: executionScore,
      buildFit: buildFitScore,
      violations: violationsPenalty,
      total,
      explain: e
    }
  };
}

function buildCardDefIndex(cardsData) {
  const defs = asArray(cardsData?.cards);
  const byId = new Map(defs.map((c) => [String(c?.id), c]));
  return { defs, byId };
}

function buildOwnedCardState(cards, defById) {
  const ownedById = new Map();
  const ownedGroups = new Set();
  const core = (Array.isArray(cards) ? cards : []).find((c) => String(c?.cardType) === 'CORE') || null;

  for (const item of asArray(cards)) {
    const id = String(item?.cardId || '');
    if (!id) continue;
    const level = Math.max(1, Math.floor(Number(item?.level || 1)));
    ownedById.set(id, level);
    const def = defById.get(id);
    const group = def?.exclusiveGroup ? String(def.exclusiveGroup) : null;
    if (group) ownedGroups.add(group);
  }

  return { ownedById, ownedGroups, coreId: core ? String(core.cardId) : null };
}

function recommendNextCards({ cardsData, template, scoreBreakdown, explain, violationsCount, cards }) {
  const { byId } = buildCardDefIndex(cardsData);
  const { ownedById, ownedGroups, coreId } = buildOwnedCardState(cards, byId);
  const objective = toObject(template?.objective);
  const constraints = toObject(template?.constraints);
  const tags = normalizeTags(template?.recommendedTags);

  const hadStopLoss = Boolean(explain?.hadStopLoss);
  const liquidated = Boolean(explain?.liquidated);
  const trades = Number.isFinite(Number(explain?.trades)) ? Number(explain.trades) : 0;
  const pnl = Number.isFinite(Number(explain?.pnl)) ? Number(explain.pnl) : 0;
  const drawdownApprox = Number.isFinite(Number(explain?.drawdownApprox)) ? Number(explain.drawdownApprox) : 0;
  const maxDrawdown = Number.isFinite(Number(objective.maxDrawdown)) ? Number(objective.maxDrawdown) : 0;
  const maxLeverage = Number.isFinite(Number(constraints.maxLeverage)) ? Number(constraints.maxLeverage) : null;

  const eligible = (cardId) => {
    const def = byId.get(String(cardId));
    if (!def) return false;
    const maxLevel = Math.max(1, Math.floor(Number(def?.maxLevel || 1)));
    const ownedLevel = ownedById.get(String(cardId)) || 0;
    if (ownedLevel >= maxLevel) return false;
    const group = def?.exclusiveGroup ? String(def.exclusiveGroup) : null;
    if (group && ownedGroups.has(group) && ownedLevel === 0) return false;
    if (String(def?.type) === 'CORE') {
      if (!coreId) return true;
      return String(coreId) === String(cardId);
    }
    return true;
  };

  const candidates = [];

  if (eligible('mod_hard_stop') && !hadStopLoss) candidates.push('mod_hard_stop');
  if (eligible('mod_limit_leverage') && (liquidated || (maxLeverage != null && maxLeverage > 1) || violationsCount > 0)) candidates.push('mod_limit_leverage');
  if (eligible('mod_position_limit') && violationsCount > 0) candidates.push('mod_position_limit');
  if (eligible('tac_flatten_all') && (liquidated || (maxDrawdown > 0 && drawdownApprox > maxDrawdown * 0.8))) candidates.push('tac_flatten_all');
  if (eligible('tac_reduce_half') && (maxDrawdown > 0 && drawdownApprox > maxDrawdown * 0.6)) candidates.push('tac_reduce_half');
  if (eligible('mod_trend_filter') && tags.has('trend')) candidates.push('mod_trend_filter');
  if (eligible('mod_trend_confirm') && tags.has('trend')) candidates.push('mod_trend_confirm');
  if (eligible('mod_fee_awareness') && trades > 6) candidates.push('mod_fee_awareness');
  if (eligible('mod_one_shot') && trades > 6) candidates.push('mod_one_shot');
  if (eligible('mod_patience_reward') && trades > 2) candidates.push('mod_patience_reward');
  if (eligible('core_guardrail') && (liquidated || violationsCount > 0 || pnl < 0)) candidates.push('core_guardrail');
  if (eligible('core_trend') && tags.has('trend') && pnl < 0) candidates.push('core_trend');

  const unique = [];
  const seen = new Set();
  for (const id of candidates) {
    if (seen.has(id)) continue;
    if (!eligible(id)) continue;
    unique.push(id);
    seen.add(id);
  }
  return unique.slice(0, 3);
}

function generatePostmortem({ cardsData, template, scoreBreakdown, explain, violations, cards, style, runtimeSummary }) {
  const e = explain && typeof explain === 'object' ? explain : {};
  const bd = scoreBreakdown && typeof scoreBreakdown === 'object' ? scoreBreakdown : {};
  const objective = toObject(template?.objective);
  const maxDrawdown = Number.isFinite(Number(objective.maxDrawdown)) ? Number(objective.maxDrawdown) : 0;
  const targetPnl = Number.isFinite(Number(objective.targetPnl)) ? Number(objective.targetPnl) : 0;
  const type = String(objective.type || 'survive');

  const pnl = Number.isFinite(Number(e.pnl)) ? Number(e.pnl) : 0;
  const trades = Number.isFinite(Number(e.trades)) ? Number(e.trades) : 0;
  const drawdownApprox = Number.isFinite(Number(e.drawdownApprox)) ? Number(e.drawdownApprox) : 0;
  const liquidated = Boolean(e.liquidated);
  const hadStopLoss = Boolean(e.hadStopLoss);
  const violationsCount = Number.isFinite(Number(e.violationsCount)) ? Number(e.violationsCount) : (Array.isArray(violations) ? violations.length : 0);

  const failTags = [];
  if (liquidated) failTags.push('liquidated');
  if (violationsCount > 0) failTags.push('violation');
  if (trades <= 0) failTags.push('no_trade');
  if (maxDrawdown > 0 && drawdownApprox > maxDrawdown) failTags.push('drawdown');
  if (!hadStopLoss) failTags.push('no_stoploss');
  const cardsIds = new Set(asArray(cards).map((c) => String(c?.cardId)));
  const rt = runtimeSummary && typeof runtimeSummary === 'object' && !Array.isArray(runtimeSummary) ? runtimeSummary : {};
  if (cardsIds.has('mod_one_shot') && trades > 2) failTags.push('overtrade');

  const passed = bd.passed != null ? Boolean(bd.passed) : null;
  const passedText = passed === true ? '通过' : passed === false ? '失败' : '结算完成';

  const styleObj = style && typeof style === 'object' && !Array.isArray(style) ? style : null;
  const styleId = styleObj?.primaryStyleId ? String(styleObj.primaryStyleId) : null;
  const failureTag = styleObj?.failureTag ? String(styleObj.failureTag) : null;
  const nextHook = styleObj?.nextHook ? String(styleObj.nextHook) : null;
  const styleName = (() => {
    if (styleId === 'discipline') return '守纪风控流';
    if (styleId === 'trend') return '趋势跟随流';
    if (styleId === 'precision') return '低频狙击流';
    if (styleId === 'volatility') return '波动防御流';
    if (styleId === 'recovery') return '恢复应急流';
    return null;
  })();
  const failureName = (() => {
    if (failureTag === 'liquidated') return '强平';
    if (failureTag === 'violation') return '违规';
    if (failureTag === 'no_trade') return '零交易';
    if (failureTag === 'no_stoploss') return '未设止损';
    if (failureTag === 'drawdown') return '回撤失守';
    if (failureTag === 'overtrade') return '过度交易';
    if (failureTag === 'tilt') return '亏损后上头';
    return failureTag;
  })();

  const styleTalk = (() => {
    if (styleId === 'discipline') return '你这局是“守规则优先”在打。';
    if (styleId === 'trend') return '你这局在做趋势：先方向，后点位。';
    if (styleId === 'precision') return '你这局在打低频：一枪解决问题。';
    if (styleId === 'volatility') return '你这局在防波动：先活下来，再谈收益。';
    if (styleId === 'recovery') return '你这局在做恢复：连亏先收手，再重建。';
    return '';
  })();

  const primaryReason = (() => {
    if (liquidated) return '强平';
    if (violationsCount > 0) return '违规';
    if (type === 'pnl' && pnl < targetPnl) return '收益未达标';
    if (type === 'survive' && trades <= 0) return '零交易';
    if (maxDrawdown > 0 && drawdownApprox > maxDrawdown) return '回撤超红线';
    return pnl >= 0 ? '稳住了' : '小亏可控';
  })();

  const deviation = (() => {
    if ((cardsIds.has('mod_hard_stop') || cardsIds.has('core_guardrail')) && !hadStopLoss) return '你拿了风控牌，但没把止损接上。';
    if (violationsCount > 0) return '你在合同约束上出现违规，先把“能不能下单”守住。';
    if (cardsIds.has('mod_trend_confirm') && rt?.trendConfirmMissed === true) return '你没确认趋势就开仓了（确认后再出手）。';
    if (maxDrawdown > 0 && drawdownApprox > maxDrawdown * 0.8) return '你在回撤边缘硬扛，应该更早减仓/清仓。';
    if (trades > 6) return '你交易次数偏高，执行纪律被稀释了。';
    if (trades <= 0) return '你没有执行任何交易动作，目标无法成立。';
    if (styleId === 'precision') return '你不是判断差，是“出手太多”。';
    if (styleId === 'trend') return '你把趋势做成了噪音：先确认方向，再执行。';
    if (styleId === 'discipline') return '你输在“越线”：先守规则，再谈收益。';
    if (styleId === 'volatility') return '你输在“把波动当普通行情”：波动升高先减仓。';
    if (styleId === 'recovery') return '你输在“亏损后的第二个决定”：先收手，再重建。';
    return '你整体执行还算一致，下一局可以做更明确的取舍。';
  })();

  const recommendedCardIds = recommendNextCards({ cardsData, template, scoreBreakdown, explain: e, violationsCount, cards });
  const nextHint = (() => {
    const { byId } = buildCardDefIndex(cardsData);
    if (recommendedCardIds.length === 0) return '下一局建议：优先补齐关键护栏。';
    const names = recommendedCardIds.map((id) => byId.get(String(id))?.name || id);
    return `下一局建议：优先拿 ${names[0]}。`;
  })();

  const stylePrefix = styleName ? `打法：${styleName}` : (styleId ? `打法：${styleId}` : '');
  const failPrefix = failureName ? `主败因：${failureName}` : (failureTag ? `主败因：${failureTag}` : '');
  const head = [stylePrefix, failPrefix].filter(Boolean).join(' · ');
  const line1 = `${head ? `${head} · ` : ''}${styleTalk ? `${styleTalk} ` : ''}结果：${passedText}（主要原因：${primaryReason}）`;
  const drama = (() => {
    const d = template?.drama ? String(template.drama) : '';
    if (d === 'setup') return '立打法';
    if (d === 'temptation') return '诱惑';
    if (d === 'shock') return '冲击';
    if (d === 'finale') return '毕业考';
    return null;
  })();
  const violationsList = Array.isArray(rt.violations) ? rt.violations : asArray(violations);
  const breathTriggered = rt?.breathTriggered === true;
  const breathStreak = Number.isFinite(Number(rt?.breathLossStreak)) ? Number(rt.breathLossStreak) : 0;
  const breathCooldownViolations = violationsList.filter((v) => String(v?.rule || '') === 'breathCooldown').length;
  const breathRespected = breathTriggered && breathCooldownViolations === 0;
  const volSpike = rt?.volatilitySpike && typeof rt.volatilitySpike === 'object' && !Array.isArray(rt.volatilitySpike) ? rt.volatilitySpike : null;
  const volRespected = rt?.volatilityRespected === true;
  const shockNotes = (() => {
    const d = template?.drama ? String(template.drama) : '';
    if (d !== 'shock') return [];
    const notes = [];
    if (volSpike) {
      const cap = Number.isFinite(Number(volSpike.cap)) ? Number(volSpike.cap) : 1;
      notes.push(volRespected ? `波动升高：你把杠杆压到 ${cap}` : '波动升高：你还在硬上杠杆');
    }
    if (breathTriggered) {
      notes.push(breathRespected ? `冷静期触发：连亏${breathStreak}次后收手` : '冷静期触发：你还想继续冲（已拦截）');
    }
    return notes;
  })();
  const line2 = `${drama ? `本关：${drama} · ` : ''}偏离点：${deviation}${shockNotes.length ? ` · ${shockNotes.join(' · ')}` : ''}`;
  const line3 = nextHook || nextHint;

  return {
    v: 1,
    lines: [line1, line2, line3],
    failTags,
    recommendedCardIds,
    recommendedCardNames: (() => {
      const { byId } = buildCardDefIndex(cardsData);
      return recommendedCardIds.map((id) => byId.get(String(id))?.name || id);
    })()
  };
}

function computeRunGrade(avgScore) {
  const s = Number(avgScore || 0);
  if (s >= 90) return 'S';
  if (s >= 80) return 'A';
  if (s >= 70) return 'B';
  if (s >= 55) return 'C';
  return 'D';
}

function generateRunSummary({ cardsData, attempts, runCards }) {
  const items = asArray(attempts);
  const scores = items.map((a) => Number(a?.score || 0)).filter((n) => Number.isFinite(n));
  const avg = scores.length ? Math.round(scores.reduce((sum, v) => sum + v, 0) / scores.length) : 0;
  const grade = computeRunGrade(avg);

  const flags = (() => {
    const attemptsFinished = items.length;
    if (attemptsFinished === 0) {
      return {
        noViolation: false,
        noLiquidation: false,
        lowFreq: false,
        allStopLoss: false,
        recoverySave: false
      };
    }

    let noViolation = true;
    let noLiquidation = true;
    let lowFreq = true;
    let allStopLoss = true;
    let recoverySave = false;

    for (const a of items) {
      const explain = a?.scoreBreakdown?.explain && typeof a.scoreBreakdown.explain === 'object' ? a.scoreBreakdown.explain : {};
      const violationsCount = Number.isFinite(Number(explain.violationsCount)) ? Number(explain.violationsCount) : 0;
      const liquidated = Boolean(explain.liquidated);
      const hadStopLoss = Boolean(explain.hadStopLoss);
      const trades = Number.isFinite(Number(explain.trades)) ? Number(explain.trades) : 0;

      if (violationsCount > 0) noViolation = false;
      if (liquidated) noLiquidation = false;
      if (!(trades > 0 && trades <= 2)) lowFreq = false;
      if (!hadStopLoss) allStopLoss = false;

      const styleId = a?.runtimeSummary?.style?.primaryStyleId ? String(a.runtimeSummary.style.primaryStyleId) : null;
      const breathLossStreak = Number.isFinite(Number(a?.runtimeSummary?.breathLossStreak)) ? Number(a.runtimeSummary.breathLossStreak) : 0;
      if (styleId === 'recovery' && a?.passed === true && breathLossStreak >= 2) recoverySave = true;
    }

    return { noViolation, noLiquidation, lowFreq, allStopLoss, recoverySave };
  })();

  const counts = (() => {
    let cleanAttempts = 0;
    let trendPassed = 0;
    for (const a of items) {
      const explain = a?.scoreBreakdown?.explain && typeof a.scoreBreakdown.explain === 'object' ? a.scoreBreakdown.explain : {};
      const violationsCount = Number.isFinite(Number(explain.violationsCount)) ? Number(explain.violationsCount) : 0;
      const hadStopLoss = Boolean(explain.hadStopLoss);
      if (violationsCount === 0 && hadStopLoss) cleanAttempts += 1;

      const styleId = a?.runtimeSummary?.style?.primaryStyleId ? String(a.runtimeSummary.style.primaryStyleId) : null;
      if (styleId === 'trend' && a?.passed === true) trendPassed += 1;
    }
    return { attemptsFinished: items.length, cleanAttempts, trendPassed };
  })();

  const postmortems = items
    .map((a) => a?.runtimeSummary?.postmortem)
    .filter((p) => p && typeof p === 'object' && !Array.isArray(p));

  const recommendedCounts = new Map();
  for (const pm of postmortems) {
    const ids = Array.isArray(pm.recommendedCardIds) ? pm.recommendedCardIds : [];
    for (const id of ids) {
      const key = String(id);
      recommendedCounts.set(key, (recommendedCounts.get(key) || 0) + 1);
    }
  }
  const recommendedCardIds = Array.from(recommendedCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .slice(0, 3);

  const mistakePool = [];
  for (const pm of postmortems) {
    const tags = Array.isArray(pm.failTags) ? pm.failTags : [];
    const lines = Array.isArray(pm.lines) ? pm.lines : [];
    if (tags.includes('liquidated')) mistakePool.push('强平风险失控');
    if (tags.includes('violation')) mistakePool.push('合同约束违规');
    if (tags.includes('drawdown')) mistakePool.push('回撤超红线');
    if (tags.includes('no_stoploss')) mistakePool.push('未设置止损');
    if (tags.includes('no_trade')) mistakePool.push('零交易无法完成目标');
    if (lines[1]) mistakePool.push(String(lines[1]).replace(/^偏离点：/, '').trim());
  }

  const mistakeCounts = new Map();
  for (const m of mistakePool) {
    const key = String(m);
    if (!key) continue;
    mistakeCounts.set(key, (mistakeCounts.get(key) || 0) + 1);
  }
  const keyMistakes = Array.from(mistakeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 2);

  const bestPool = [];
  for (const a of items) {
    const explain = a?.scoreBreakdown?.explain || {};
    const trades = Number(explain.trades || 0);
    const hadStopLoss = Boolean(explain.hadStopLoss);
    const liquidated = Boolean(explain.liquidated);
    if (hadStopLoss) bestPool.push('止损纪律');
    if (trades > 0 && trades <= 2) bestPool.push('少交易高质量');
    if (!liquidated) bestPool.push('避免强平');
  }
  const bestCounts = new Map();
  for (const b of bestPool) {
    const key = String(b);
    bestCounts.set(key, (bestCounts.get(key) || 0) + 1);
  }
  const bestActions = Array.from(bestCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 2);

  const { byId } = buildCardDefIndex(cardsData);
  const recommendedCardNames = recommendedCardIds.map((id) => byId.get(String(id))?.name || id);

  const styleCounts = new Map();
  const failureCounts = new Map();
  let nextHook = null;
  for (const a of items) {
    const style = a?.runtimeSummary?.style;
    const styleId = style?.primaryStyleId ? String(style.primaryStyleId) : null;
    const fail = style?.failureTag ? String(style.failureTag) : null;
    const hook = style?.nextHook ? String(style.nextHook) : null;
    if (styleId) styleCounts.set(styleId, (styleCounts.get(styleId) || 0) + 1);
    if (fail) failureCounts.set(fail, (failureCounts.get(fail) || 0) + 1);
    if (hook) nextHook = hook;
  }
  const primaryStyleId = Array.from(styleCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const failureTagTop = Array.from(failureCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const distribution = (() => {
    const obj = {};
    for (const [k, v] of styleCounts.entries()) {
      obj[String(k)] = Number(v) || 0;
    }
    return obj;
  })();

  const styleName = (id) => {
    if (id === 'discipline') return '守纪风控流';
    if (id === 'trend') return '趋势跟随流';
    if (id === 'precision') return '低频狙击流';
    if (id === 'volatility') return '波动防御流';
    if (id === 'recovery') return '恢复应急流';
    return id ? String(id) : null;
  };

  const recommendedStyleId = (() => {
    if (failureTagTop === 'violation' || failureTagTop === 'no_stoploss') return 'discipline';
    if (failureTagTop === 'overtrade') return 'precision';
    if (failureTagTop === 'tilt') return 'recovery';
    if (failureTagTop === 'drawdown') return 'volatility';
    if (failureTagTop === 'liquidated') return 'discipline';
    if (failureTagTop === 'no_trade') return 'discipline';
    return primaryStyleId;
  })();
  const recommendedStyleName = styleName(recommendedStyleId);

  return {
    v: 1,
    avg,
    grade,
    keyMistakes,
    bestActions,
    recommendedCardIds,
    recommendedCardNames,
    primaryStyleId,
    distribution,
    failureTagTop,
    nextHook,
    recommendedStyleId,
    recommendedStyleName,
    flags,
    counts,
    style: { primaryStyleId, distribution, failureTagTop, nextHook },
    cards: asArray(runCards).map((c) => ({ cardId: String(c.cardId), cardType: String(c.cardType), level: c.level }))
  };
}

module.exports = {
  getContractTemplate,
  pickNextContract,
  generateChoice,
  normalizeScoreBreakdown,
  computeAttemptResult,
  computeStyleScores,
  pickFailureTag,
  pickNextHook,
  generatePostmortem,
  generateRunSummary
};
