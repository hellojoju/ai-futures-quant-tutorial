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

async function tradeOnce(jar) {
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

  return jar;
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
    body: JSON.stringify({ seed: 'e2e-exams', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-exams' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;

  for (let i = 0; i < 3; i += 1) {
    const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = next.jar;
    if (!next.res.ok || !next.body?.success) {
      throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
    }
    const template = next.body.data.template;
    const templateVersion = next.body.data.templateVersion;

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-exams' }, templateVersion })
    });
    jar = attemptStart.jar;
    if (!attemptStart.res.ok || !attemptStart.body?.success) {
      throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
    }
    const attemptId = attemptStart.body.data.id;

    jar = await tradeOnce(jar);

    const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ scoreBreakdown: { explain: { notes: [`e2e-exams-${i}`] } } })
    });
    jar = finishAttempt.jar;
    if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
      throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
    }
  }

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

  const exams = profile.body.data?.careerExams || {};
  const basic = exams.exam_basic_operator;
  if (!basic || basic.passed !== true) {
    throw new Error(`expected exam_basic_operator passed, got ${JSON.stringify(exams)}`);
  }

  console.log('[Run Exams E2E] PASS');
})().catch((err) => {
  console.error('[Run Exams E2E] FAIL', err);
  process.exitCode = 1;
});

