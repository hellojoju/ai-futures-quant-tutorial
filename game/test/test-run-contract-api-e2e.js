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

  const startRun = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'e2e-seed', difficulty: 'rookie', metadata: { source: 'e2e' } })
  });
  jar = startRun.jar;
  if (!startRun.res.ok || !startRun.body?.success) {
    throw new Error(`run start failed: ${startRun.res.status} ${JSON.stringify(startRun.body)}`);
  }
  const runId = startRun.body.data.id;

  const startAttempt = await apiJson(`/api/run/${runId}/contract/contract_survive_01/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { tier: 'rookie' }, templateVersion: '0.1.0' })
  });
  jar = startAttempt.jar;
  if (!startAttempt.res.ok || !startAttempt.body?.success) {
    throw new Error(`attempt start failed: ${startAttempt.res.status} ${JSON.stringify(startAttempt.body)}`);
  }
  const attemptId = startAttempt.body.data.id;

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({
      passed: true,
      score: 92,
      grade: 'S',
      scoreBreakdown: { objective: 50, risk: 25, execution: 12, buildFit: 5, total: 92 },
      runtimeSummary: { notes: 'e2e' }
    })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  const nextChoice = await apiJson(`/api/run/${runId}/next-choice`, jar, {
    method: 'POST',
    body: JSON.stringify({ attemptId })
  });
  jar = nextChoice.jar;
  if (!nextChoice.res.ok || !nextChoice.body?.success) {
    throw new Error(`next choice failed: ${nextChoice.res.status} ${JSON.stringify(nextChoice.body)}`);
  }
  const dealId = nextChoice.body.data.dealId;
  const pick = (nextChoice.body.data.items || [])[0];
  if (!dealId || !pick?.cardId) {
    throw new Error('next choice response invalid');
  }

  const choose = await apiJson(`/api/run/${runId}/choice`, jar, {
    method: 'POST',
    body: JSON.stringify({ cardId: pick.cardId, cardType: pick.cardType, level: pick.level, source: 'e2e', dealId })
  });
  jar = choose.jar;
  if (!choose.res.ok || !choose.body?.success) {
    throw new Error(`choice failed: ${choose.res.status} ${JSON.stringify(choose.body)}`);
  }

  const finishRun = await apiJson(`/api/run/${runId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ score: 92, grade: 'S', summary: { attempts: 1 }, status: 'FINISHED' })
  });
  jar = finishRun.jar;
  if (!finishRun.res.ok || !finishRun.body?.success) {
    throw new Error(`run finish failed: ${finishRun.res.status} ${JSON.stringify(finishRun.body)}`);
  }

  const history = await apiJson('/api/run/history?limit=5', jar, { method: 'GET' });
  jar = history.jar;
  if (!history.res.ok || !history.body?.success) {
    throw new Error(`history failed: ${history.res.status} ${JSON.stringify(history.body)}`);
  }
  const ids = (history.body.data || []).map((item) => item.id);
  if (!ids.includes(runId)) {
    throw new Error('history does not include run');
  }

  console.log('[Run Contract API E2E] PASS', { runId, attemptId });
})().catch((err) => {
  console.error('[Run Contract API E2E] FAIL', err);
  process.exitCode = 1;
});
