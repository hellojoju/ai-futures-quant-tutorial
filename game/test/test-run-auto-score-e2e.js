const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3001';

function getSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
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

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'auto-score', difficulty: 'rookie', metadata: { source: 'e2e-auto-score' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;

  const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = nextContract.jar;
  if (!nextContract.res.ok || !nextContract.body?.success) {
    throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
  }
  const templateId = nextContract.body.data.template.id;

  const startAttempt = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'auto-score' }, templateVersion: nextContract.body.data.templateVersion })
  });
  jar = startAttempt.jar;
  if (!startAttempt.res.ok || !startAttempt.body?.success) {
    throw new Error(`attempt start failed: ${startAttempt.res.status} ${JSON.stringify(startAttempt.body)}`);
  }
  const attemptId = startAttempt.body.data.id;

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({
      passed: null,
      scoreBreakdown: { explain: { notes: ['auto-score'] } }
    })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  const data = finishAttempt.body.data;
  if (typeof data.passed !== 'boolean') {
    throw new Error(`passed should be boolean: ${JSON.stringify(data)}`);
  }
  if (!data.grade || typeof data.grade !== 'string') {
    throw new Error(`grade missing: ${JSON.stringify(data)}`);
  }
  if (!Number.isFinite(Number(data.score))) {
    throw new Error(`score invalid: ${JSON.stringify(data)}`);
  }
  if (!Number.isFinite(Number(data.scoreBreakdown?.total))) {
    throw new Error(`breakdown total invalid: ${JSON.stringify(data.scoreBreakdown)}`);
  }

  console.log('[Run Auto Score E2E] PASS', { runId, attemptId, passed: data.passed, score: data.score, grade: data.grade });
})().catch((err) => {
  console.error('[Run Auto Score E2E] FAIL', err);
  process.exitCode = 1;
});

