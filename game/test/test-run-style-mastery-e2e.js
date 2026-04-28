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

async function patchAttemptStyle(attemptId, styleId) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  const row = await prisma.contractAttempt.findUnique({ where: { id: String(attemptId) }, select: { runtimeSummary: true } });
  const current = row?.runtimeSummary && typeof row.runtimeSummary === 'object' && !Array.isArray(row.runtimeSummary) ? row.runtimeSummary : {};
  const style = current.style && typeof current.style === 'object' && !Array.isArray(current.style) ? current.style : {};
  const next = { ...current, style: { ...style, primaryStyleId: String(styleId) } };
  await prisma.contractAttempt.update({ where: { id: String(attemptId) }, data: { runtimeSummary: next } });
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
    body: JSON.stringify({ seed: 'e2e-style-mastery', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-style-mastery' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;

  const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = next.jar;
  if (!next.res.ok || !next.body?.success) {
    throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
  }
  const templateId = next.body.data.template.id;
  const templateVersion = next.body.data.templateVersion;

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-style-mastery' }, templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) {
    throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  }
  const attemptId = attemptStart.body.data.id;

  const open = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1, stopLossPrice: 1 })
  });
  jar = open.jar;
  if (!open.res.ok || !open.body?.success) {
    throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
  }
  const close = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
  });
  jar = close.jar;
  if (!close.res.ok || !close.body?.success) {
    throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
  }

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['style-mastery'] } } })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  await patchAttemptStyle(attemptId, 'precision');

  const finishRun = await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'FINISHED' }) });
  jar = finishRun.jar;
  if (!finishRun.res.ok || !finishRun.body?.success) {
    throw new Error(`run finish failed: ${finishRun.res.status} ${JSON.stringify(finishRun.body)}`);
  }

  const profile = await apiJson('/api/run/profile', jar, { method: 'GET' });
  jar = profile.jar;
  if (!profile.res.ok || !profile.body?.success) {
    throw new Error(`profile failed: ${profile.res.status} ${JSON.stringify(profile.body)}`);
  }

  const mastery = profile.body.data?.styleMastery;
  const precision = mastery?.precision;
  if (!precision || typeof precision !== 'object') {
    throw new Error(`missing precision mastery: ${JSON.stringify(mastery)}`);
  }
  if (Number(precision.xp || 0) < 1) {
    throw new Error(`expected precision xp >= 1, got ${JSON.stringify(precision)}`);
  }
  if (Number(precision.level || 0) < 1) {
    throw new Error(`expected precision level >= 1, got ${JSON.stringify(precision)}`);
  }

  console.log('[Run Style Mastery E2E] PASS');
})().catch((err) => {
  console.error('[Run Style Mastery E2E] FAIL', err);
  process.exitCode = 1;
});

