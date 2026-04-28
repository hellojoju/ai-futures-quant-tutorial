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
  if (!guest.res.ok || !guest.body?.success) throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'e2e-run-summary-dist', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-run-summary-dist' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  const runId = runStart.body.data.id;

  const attempts = [];
  for (let i = 0; i < 2; i += 1) {
    const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = next.jar;
    if (!next.res.ok || !next.body?.success) throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
    const template = next.body.data.template;
    const templateVersion = next.body.data.templateVersion;

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-run-summary-dist' }, templateVersion })
    });
    jar = attemptStart.jar;
    if (!attemptStart.res.ok || !attemptStart.body?.success) throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
    const attemptId = attemptStart.body.data.id;

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['summary-dist'] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) throw new Error(`attempt finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);

    attempts.push(attemptId);
  }

  for (const id of attempts) {
    await patchAttemptStyle(id, 'trend');
  }

  const runFinish = await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'FINISHED' }) });
  jar = runFinish.jar;
  if (!runFinish.res.ok || !runFinish.body?.success) throw new Error(`run finish failed: ${runFinish.res.status} ${JSON.stringify(runFinish.body)}`);
  const summary = runFinish.body.data?.summary;
  if (!summary || typeof summary !== 'object') throw new Error(`missing summary: ${JSON.stringify(runFinish.body.data)}`);
  if (summary.primaryStyleId !== 'trend') throw new Error(`expected primaryStyleId=trend, got ${JSON.stringify(summary.primaryStyleId)}`);
  if (!summary.distribution || typeof summary.distribution !== 'object') throw new Error(`missing distribution: ${JSON.stringify(summary)}`);
  if (Number(summary.distribution.trend || 0) !== 2) throw new Error(`expected distribution.trend=2, got ${JSON.stringify(summary.distribution)}`);

  console.log('[Run Summary Distribution E2E] PASS');
})().catch((err) => {
  console.error('[Run Summary Distribution E2E] FAIL', err);
  process.exitCode = 1;
});

