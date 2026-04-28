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

  const before = await apiJson('/api/run/daily-goals', jar, { method: 'GET' });
  jar = before.jar;
  if (!before.res.ok || !before.body?.success) {
    throw new Error(`daily goals failed: ${before.res.status} ${JSON.stringify(before.body)}`);
  }
  if (!Array.isArray(before.body.data?.goals) || before.body.data.goals.length < 2) {
    throw new Error(`daily goals invalid: ${JSON.stringify(before.body.data)}`);
  }

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'e2e-daily-goals', difficulty: 'rookie', metadata: { source: 'e2e-daily' } })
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
  const templateVersion = nextContract.body.data.templateVersion;

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-daily' }, templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) {
    throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  }
  const attemptId = attemptStart.body.data.id;

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-daily'] } } })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  const finishRun = await apiJson(`/api/run/${runId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ status: 'FINISHED' })
  });
  jar = finishRun.jar;
  if (!finishRun.res.ok || !finishRun.body?.success) {
    throw new Error(`run finish failed: ${finishRun.res.status} ${JSON.stringify(finishRun.body)}`);
  }

  const after = await apiJson('/api/run/daily-goals', jar, { method: 'GET' });
  jar = after.jar;
  if (!after.res.ok || !after.body?.success) {
    throw new Error(`daily goals failed: ${after.res.status} ${JSON.stringify(after.body)}`);
  }
  if (!Number.isFinite(Number(after.body.data?.summary?.runsToday))) {
    throw new Error(`daily goals summary invalid: ${JSON.stringify(after.body.data)}`);
  }

  const stats = await apiJson('/api/run/stats', jar, { method: 'GET' });
  jar = stats.jar;
  if (!stats.res.ok || !stats.body?.success) {
    throw new Error(`run stats failed: ${stats.res.status} ${JSON.stringify(stats.body)}`);
  }
  if (!Number.isFinite(Number(stats.body.data?.runsTotal))) {
    throw new Error(`run stats invalid: ${JSON.stringify(stats.body.data)}`);
  }

  console.log('[Run Daily Goals E2E] PASS');
})().catch((err) => {
  console.error('[Run Daily Goals E2E] FAIL', err);
  process.exitCode = 1;
});

