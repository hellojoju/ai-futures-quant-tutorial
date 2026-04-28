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

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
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
    body: JSON.stringify({ seed: 'e2e-replay', difficulty: 'rookie', metadata: { source: 'e2e-replay' } })
  });
  jar = runStart.jar;
  const runId = runStart.body.data.id;

  const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = nextContract.jar;
  if (!nextContract.res.ok || !nextContract.body?.success) {
    throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
  }
  const template = nextContract.body.data.template;
  const templateId = template.id;
  const templateVersion = nextContract.body.data.templateVersion;
  const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-replay' }, templateVersion })
  });
  jar = attemptStart.jar;
  const attemptId = attemptStart.body.data.id;

  if (template?.constraints?.maxLeverage != null) {
    const bad = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: maxLev + 1 })
    });
    jar = bad.jar;
    if (bad.res.status !== 400) {
      throw new Error(`expected violation 400, got ${bad.res.status} ${JSON.stringify(bad.body)}`);
    }
  }

  const open = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: maxLev })
  });
  jar = open.jar;
  if (!open.res.ok || !open.body?.success) {
    throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
  }

  const close = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: maxLev })
  });
  jar = close.jar;
  if (!close.res.ok || !close.body?.success) {
    throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
  }

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-replay'] } } })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`finish attempt failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  const finishRun = await apiJson(`/api/run/${runId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ status: 'FINISHED' })
  });
  jar = finishRun.jar;
  if (!finishRun.res.ok || !finishRun.body?.success) {
    throw new Error(`finish run failed: ${finishRun.res.status} ${JSON.stringify(finishRun.body)}`);
  }

  const replay = await apiJson(`/api/run/${runId}/replay`, jar, { method: 'GET' });
  jar = replay.jar;
  if (!replay.res.ok || !replay.body?.success) {
    throw new Error(`replay failed: ${replay.res.status} ${JSON.stringify(replay.body)}`);
  }
  const data = replay.body.data;
  if (!Array.isArray(data.attempts) || data.attempts.length < 1) {
    throw new Error(`replay attempts invalid: ${JSON.stringify(data)}`);
  }
  if (!Array.isArray(data.violations)) {
    throw new Error(`replay violations invalid: ${JSON.stringify(data.violations)}`);
  }
  if (!Array.isArray(data.trades) || data.trades.length < 1) {
    throw new Error(`replay trades invalid: ${JSON.stringify(data.trades)}`);
  }
  const pm = data.attempts[0]?.runtimeSummary?.postmortem;
  if (!pm || !Array.isArray(pm.lines) || pm.lines.length !== 3) {
    throw new Error(`replay postmortem invalid: ${JSON.stringify(pm)}`);
  }

  console.log('[Run Replay E2E] PASS');
})().catch((err) => {
  console.error('[Run Replay E2E] FAIL', err);
  process.exitCode = 1;
});
