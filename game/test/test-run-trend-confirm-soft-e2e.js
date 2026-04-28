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

async function seedDescendingKlines(code) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  const now = Date.now();
  for (let i = 0; i < 10; i += 1) {
    const close = 100 - i * 0.2;
    const ts = new Date(now + i * 1000);
    await prisma.kline.upsert({
      where: { code_timestamp: { code, timestamp: ts } },
      update: { open: close, high: close, low: close, close, volume: 1000 },
      create: { code, open: close, high: close, low: close, close, volume: 1000, timestamp: ts }
    });
  }
  await prisma.$disconnect();
}

async function injectRunCard({ userId, runId, cardId, level }) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  await prisma.runCard.upsert({
    where: { runId_cardId: { runId, cardId } },
    update: { cardType: 'MODULE', level: Number(level || 1), source: 'e2e-trend-confirm-soft' },
    create: { userId, runId, cardId, cardType: 'MODULE', level: Number(level || 1), source: 'e2e-trend-confirm-soft' }
  });
  await prisma.$disconnect();
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'e2e-trend-confirm-soft', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-trend-confirm-soft' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  const runId = runStart.body.data.id;
  const userId = runStart.body.data.userId;

  await injectRunCard({ userId, runId, cardId: 'mod_trend_confirm', level: 1 });
  await seedDescendingKlines('RB0');

  const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = next.jar;
  const templateId = next.body.data.template.id;
  const templateVersion = next.body.data.templateVersion;

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-trend-confirm-soft' }, templateVersion })
  });
  jar = attemptStart.jar;
  const attemptId = attemptStart.body.data.id;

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

  const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['trend-confirm-soft'] } } })
  });
  jar = finish.jar;
  if (!finish.res.ok || !finish.body?.success) throw new Error(`finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
  const rs = finish.body.data.runtimeSummary;
  if (rs?.trendConfirmMissed !== true) throw new Error(`expected trendConfirmMissed=true, got ${JSON.stringify(rs)}`);
  const line2 = String(rs?.postmortem?.lines?.[1] || '');
  if (!line2.includes('没确认趋势')) throw new Error(`expected postmortem mention 没确认趋势, got ${JSON.stringify(rs?.postmortem?.lines)}`);

  console.log('[Run Trend Confirm Soft E2E] PASS');
})().catch((err) => {
  console.error('[Run Trend Confirm Soft E2E] FAIL', err);
  process.exitCode = 1;
});

