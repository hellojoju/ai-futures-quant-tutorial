const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3001';

function getSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const value = headers.get('set-cookie');
  return value ? [value] : [];
}

function mergeCookieJar(jar, setCookies) {
  const next = new Map(jar);
  for (const header of setCookies || []) {
    const [pair] = String(header).split(';');
    const [name, ...rest] = pair.split('=');
    if (!name || rest.length === 0) continue;
    next.set(name.trim(), `${name.trim()}=${rest.join('=').trim()}`);
  }
  return next;
}

function cookieHeader(jar) {
  return Array.from(jar.values()).join('; ');
}

async function apiJson(path, jar, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      ...(jar.size ? { Cookie: cookieHeader(jar) } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  const setCookies = getSetCookies(res.headers);
  const nextJar = mergeCookieJar(jar, setCookies);

  let body = null;
  try {
    body = await res.json();
  } catch (_e) {
    body = null;
  }

  return { res, body, jar: nextJar };
}

async function injectRunCards({ userId, runId, cardIds }) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  for (const id of cardIds) {
    await prisma.runCard.upsert({
      where: { runId_cardId: { runId, cardId: String(id) } },
      update: { cardType: String(id).startsWith('core_') ? 'CORE' : 'MODULE', level: 1, source: 'e2e-beta-style' },
      create: { userId, runId, cardId: String(id), cardType: String(id).startsWith('core_') ? 'CORE' : 'MODULE', level: 1, source: 'e2e-beta-style' }
    });
  }
  await prisma.$disconnect();
}

async function patchAttemptRuntimeSummary(attemptId, patch) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  const row = await prisma.contractAttempt.findUnique({ where: { id: String(attemptId) }, select: { runtimeSummary: true } });
  const current = row?.runtimeSummary && typeof row.runtimeSummary === 'object' && !Array.isArray(row.runtimeSummary) ? row.runtimeSummary : {};
  const next = { ...current, ...(patch || {}) };
  await prisma.contractAttempt.update({ where: { id: String(attemptId) }, data: { runtimeSummary: next } });
  await prisma.$disconnect();
}

async function runOneStyle({ jar, expectedStyleId, cardIds, attemptRuntimePatch, tradeMode, expectedPhrase }) {
  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: `e2e-beta-style-${expectedStyleId}-${Date.now()}`, difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-beta-style' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  const runId = runStart.body.data.id;
  const userId = runStart.body.data.userId;

  if (Array.isArray(cardIds) && cardIds.length) {
    await injectRunCards({ userId, runId, cardIds });
  }

  const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = next.jar;
  if (!next.res.ok || !next.body?.success) throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
  const template = next.body.data.template;
  const templateVersion = next.body.data.templateVersion;

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-beta-style' }, templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  const attemptId = attemptStart.body.data.id;

  if (attemptRuntimePatch) await patchAttemptRuntimeSummary(attemptId, attemptRuntimePatch);

  if (tradeMode === 'stoploss') {
    const open = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
    });
    jar = open.jar;
    if (!open.res.ok || !open.body?.success) throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
    const close = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
    });
    jar = close.jar;
    if (!close.res.ok || !close.body?.success) throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
  } else if (tradeMode === 'no_stoploss') {
    const open = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1 })
    });
    jar = open.jar;
    if (!open.res.ok || !open.body?.success) throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
    const close = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
    });
    jar = close.jar;
    if (!close.res.ok || !close.body?.success) throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
  }

  const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['beta-style'] } } })
  });
  jar = finish.jar;
  if (!finish.res.ok || !finish.body?.success) throw new Error(`attempt finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);

  const rs = finish.body.data.runtimeSummary;
  const styleId = rs?.style?.primaryStyleId ? String(rs.style.primaryStyleId) : null;
  if (styleId !== expectedStyleId) {
    throw new Error(`style mismatch expected=${expectedStyleId} got=${styleId} full=${JSON.stringify(rs?.style)}`);
  }
  const line1 = String(rs?.postmortem?.lines?.[0] || '');
  if (!line1.includes(expectedPhrase)) {
    throw new Error(`expected postmortem line1 include "${expectedPhrase}", got ${JSON.stringify(rs?.postmortem?.lines)}`);
  }
  if (!String(rs?.style?.failureTag || '').length) {
    throw new Error(`missing failureTag: ${JSON.stringify(rs?.style)}`);
  }
  if (!String(rs?.style?.nextHook || '').length) {
    throw new Error(`missing nextHook: ${JSON.stringify(rs?.style)}`);
  }

  const end = await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'ABANDONED' }) });
  jar = end.jar;
  return jar;
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);

  jar = await runOneStyle({
    jar,
    expectedStyleId: 'discipline',
    cardIds: ['core_guardrail'],
    tradeMode: 'stoploss',
    expectedPhrase: '守规则优先'
  });
  jar = await runOneStyle({
    jar,
    expectedStyleId: 'precision',
    cardIds: [],
    tradeMode: 'no_stoploss',
    expectedPhrase: '打低频'
  });
  jar = await runOneStyle({
    jar,
    expectedStyleId: 'trend',
    cardIds: ['mod_trend_filter'],
    tradeMode: null,
    expectedPhrase: '先方向'
  });
  jar = await runOneStyle({
    jar,
    expectedStyleId: 'volatility',
    cardIds: ['mod_volatility_guard'],
    tradeMode: null,
    expectedPhrase: '防波动'
  });
  jar = await runOneStyle({
    jar,
    expectedStyleId: 'recovery',
    cardIds: ['mod_breath'],
    attemptRuntimePatch: { breathLossStreak: 2, breathTriggered: true, violations: [] },
    tradeMode: null,
    expectedPhrase: '做恢复'
  });

  console.log('[Run Beta Style E2E] PASS');
})().catch((err) => {
  console.error('[Run Beta Style E2E] FAIL', err);
  process.exitCode = 1;
});

