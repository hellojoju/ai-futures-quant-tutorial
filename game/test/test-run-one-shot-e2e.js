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

async function acquireCardInFreshRun(jar, targetCardId) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: `e2e-one-shot-${Date.now()}`, difficulty: 'rookie', metadata: { source: 'e2e-one-shot' } })
  });
  const nextJar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    await prisma.$disconnect();
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }

  const runId = runStart.body.data.id;
  const userId = runStart.body.data.userId;

  await prisma.runCard.upsert({
    where: { runId_cardId: { runId, cardId: String(targetCardId) } },
    update: { cardType: 'MODULE', level: 1, source: 'e2e-one-shot' },
    create: { userId, runId, cardId: String(targetCardId), cardType: 'MODULE', level: 1, source: 'e2e-one-shot' }
  });

  await prisma.$disconnect();
  return { jar: nextJar, runId };
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  const acquired = await acquireCardInFreshRun(jar, 'mod_one_shot');
  jar = acquired.jar;
  const runId = acquired.runId;

  const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = nextContract.jar;
  const template = nextContract.body.data.template;
  const templateVersion = nextContract.body.data.templateVersion;

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-one-shot' }, templateVersion })
  });
  jar = attemptStart.jar;

  const open1 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  jar = open1.jar;
  if (!open1.res.ok || !open1.body?.success) {
    throw new Error(`open1 failed: ${open1.res.status} ${JSON.stringify(open1.body)}`);
  }

  const close1 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
  });
  jar = close1.jar;
  if (!close1.res.ok || !close1.body?.success) {
    throw new Error(`close1 failed: ${close1.res.status} ${JSON.stringify(close1.body)}`);
  }

  const open2 = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  if (open2.res.status !== 400 || open2.body?.error !== 'Run 合同限制：只做一枪（本关交易次数已达上限）') {
    throw new Error(`expected one-shot limit, got ${open2.res.status} ${JSON.stringify(open2.body)}`);
  }

  console.log('[Run One Shot E2E] PASS');
})().catch((err) => {
  console.error('[Run One Shot E2E] FAIL', err);
  process.exitCode = 1;
});
