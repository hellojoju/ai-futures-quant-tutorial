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

async function setLatestClose(code, close, offsetMs) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  const ts = new Date(Date.now() + (offsetMs || 0));
  await prisma.kline.upsert({
    where: { code_timestamp: { code, timestamp: ts } },
    update: { open: close, high: close, low: close, close, volume: 1000 },
    create: { code, open: close, high: close, low: close, close, volume: 1000, timestamp: ts }
  });
  await prisma.$disconnect();
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'e2e-shock-breath', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-shock-breath' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;
  const userId = runStart.body.data.userId;

  for (let stage = 1; stage <= 2; stage += 1) {
    const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = next.jar;
    const template = next.body.data.template;
    const templateVersion = next.body.data.templateVersion;

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-shock-breath' }, templateVersion })
    });
    jar = attemptStart.jar;
    const attemptId = attemptStart.body.data.id;

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ scoreBreakdown: { explain: { notes: [`stage-${stage}`] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`finish stage ${stage} failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }
  }

  const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = next.jar;
  const shock = next.body.data.template;
  const templateVersion = next.body.data.templateVersion;
  if (String(shock.drama) !== 'shock') {
    throw new Error(`expected shock stage, got ${JSON.stringify(shock)}`);
  }

  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  await prisma.runCard.upsert({
    where: { runId_cardId: { runId, cardId: 'mod_breath' } },
    update: { cardType: 'MODULE', level: 1, source: 'e2e-shock-breath' },
    create: { userId, runId, cardId: 'mod_breath', cardType: 'MODULE', level: 1, source: 'e2e-shock-breath' }
  });
  await prisma.$disconnect();

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${shock.id}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-shock-breath' }, templateVersion })
  });
  jar = attemptStart.jar;
  const attemptId = attemptStart.body.data.id;

  await setLatestClose('RB0', 100, 1000);
  const open1 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  jar = open1.jar;
  if (!open1.res.ok || !open1.body?.success) {
    throw new Error(`open1 failed: ${open1.res.status} ${JSON.stringify(open1.body)}`);
  }
  await setLatestClose('RB0', 90, 2000);
  const close1 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
  });
  jar = close1.jar;
  if (!close1.res.ok || !close1.body?.success) {
    throw new Error(`close1 failed: ${close1.res.status} ${JSON.stringify(close1.body)}`);
  }

  await setLatestClose('RB0', 90, 3000);
  const open2 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  jar = open2.jar;
  if (!open2.res.ok || !open2.body?.success) {
    throw new Error(`open2 failed: ${open2.res.status} ${JSON.stringify(open2.body)}`);
  }
  await setLatestClose('RB0', 80, 4000);
  const close2 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
  });
  jar = close2.jar;
  if (!close2.res.ok || !close2.body?.success) {
    throw new Error(`close2 failed: ${close2.res.status} ${JSON.stringify(close2.body)}`);
  }

  const open3 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  if (open3.res.status !== 400 || open3.body?.error !== 'Run 合同限制：冷静期内禁止下单') {
    throw new Error(`expected breath cooldown block, got ${open3.res.status} ${JSON.stringify(open3.body)}`);
  }

  const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['shock-breath'] } } })
  });
  jar = finish.jar;
  if (!finish.res.ok || !finish.body?.success) {
    throw new Error(`finish shock failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
  }
  const rs = finish.body.data.runtimeSummary;
  const pm = rs?.postmortem?.lines || [];
  if (rs?.breathTriggered !== true) {
    throw new Error(`expected breathTriggered=true, got ${JSON.stringify(rs)}`);
  }
  if (!(Number(rs?.breathLossStreak || 0) >= 2)) {
    throw new Error(`expected breathLossStreak>=2, got ${JSON.stringify(rs)}`);
  }
  if (!rs?.breathCooldownUntil) {
    throw new Error(`expected breathCooldownUntil, got ${JSON.stringify(rs)}`);
  }
  if (!Array.isArray(rs?.violations) || rs.violations.length === 0) {
    throw new Error(`expected violations recorded for cooldown, got ${JSON.stringify(rs)}`);
  }
  if (!String(pm[1] || '').includes('冷静期触发')) {
    throw new Error(`expected postmortem mention 冷静期触发, got ${JSON.stringify(pm)}`);
  }

  console.log('[Run Shock Breath E2E] PASS');
})().catch((err) => {
  console.error('[Run Shock Breath E2E] FAIL', err);
  process.exitCode = 1;
});
