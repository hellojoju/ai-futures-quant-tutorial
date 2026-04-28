const { loadCards, loadContracts } = require('../utils/run-content');
const runEngine = require('./run-engine');

function asObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  return {};
}

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function cardLevel(cards, cardId) {
  const hit = (cards || []).find((c) => String(c.cardId) === String(cardId));
  return hit ? clampInt(hit.level, 1, 99, 1) : 0;
}

function computeEffectiveConstraints({ template, cards }) {
  const base = asObject(template?.constraints);
  const next = { ...base };

  const hardStopLevel = cardLevel(cards, 'mod_hard_stop');
  if (hardStopLevel > 0) {
    next.requiredStopLoss = true;
  }

  const leverageLimitLevel = Math.max(cardLevel(cards, 'mod_limit_leverage'), cardLevel(cards, 'core_guardrail'));
  if (leverageLimitLevel > 0) {
    const cap = Math.max(1, 4 - leverageLimitLevel);
    if (next.maxLeverage == null) next.maxLeverage = cap;
    else next.maxLeverage = Math.min(Number(next.maxLeverage), cap);
  }

  const positionLimitLevel = cardLevel(cards, 'mod_position_limit');
  if (positionLimitLevel > 0) {
    next.forbidAddPosition = true;
    const cap = Math.max(1, 3 - positionLimitLevel);
    if (next.maxQuantity == null) next.maxQuantity = cap;
    else next.maxQuantity = Math.min(Number(next.maxQuantity), cap);
  }

  if (next.maxLeverage != null) next.maxLeverage = clampInt(next.maxLeverage, 1, 200, 1);
  if (next.maxQuantity != null) next.maxQuantity = clampInt(next.maxQuantity, 1, 999999, 1);

  return next;
}

async function getActiveRunContext(tx, userId) {
  if (!userId) return null;
  const run = await tx.run.findFirst({
    where: { userId, status: 'RUNNING' },
    orderBy: { startedAt: 'desc' }
  });
  if (!run) return null;

  const attempt = await tx.contractAttempt.findFirst({
    where: { userId, runId: run.id, status: 'IN_PROGRESS' },
    orderBy: { startedAt: 'desc' }
  });
  if (!attempt) return null;

  const contractsData = loadContracts();
  const template = runEngine.getContractTemplate(contractsData, attempt.templateId);

  const cards = await tx.runCard.findMany({
    where: { userId, runId: run.id },
    select: { cardId: true, cardType: true, level: true }
  });

  const constraints = computeEffectiveConstraints({ template, cards });
  const cardsData = loadCards();

  return {
    run,
    attempt,
    template,
    constraints,
    contractsVersion: contractsData?.version || null,
    cards,
    cardsDataVersion: cardsData?.version || null
  };
}

module.exports = {
  getActiveRunContext
};
