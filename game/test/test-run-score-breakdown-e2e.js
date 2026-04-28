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

async function ensureNoRunningRun(jar) {
  let nextJar = jar;
  const history = await apiJson('/api/run/history?limit=1', nextJar, { method: 'GET' });
  nextJar = history.jar;
  if (!history.res.ok || !history.body?.success) return nextJar;
  const latest = Array.isArray(history.body.data) ? history.body.data[0] : null;
  if (latest && String(latest.status) === 'RUNNING') {
    const finish = await apiJson(`/api/run/${latest.id}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ status: 'ABANDONED' })
    });
    nextJar = finish.jar;
  }
  return nextJar;
}

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

async function startRunWithSurviveContract(jar, seedPrefix) {
  let nextJar = jar;
  for (let i = 0; i < 30; i += 1) {
    nextJar = await ensureNoRunningRun(nextJar);
    const runStart = await apiJson('/api/run/start', nextJar, {
      method: 'POST',
      body: JSON.stringify({ seed: `${seedPrefix}-${i}`, difficulty: 'rookie', metadata: { source: 'e2e-score' } })
    });
    nextJar = runStart.jar;
    if (!runStart.res.ok || !runStart.body?.success) {
      throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
    }
    const runId = runStart.body.data.id;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, nextJar, { method: 'GET' });
    nextJar = nextContract.jar;
    if (!nextContract.res.ok || !nextContract.body?.success) {
      throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
    }
    const template = nextContract.body.data.template;
    const objectiveType = String(template?.objective?.type || 'survive');
    if (objectiveType === 'survive' && template?.constraints?.maxLeverage != null) {
      return { jar: nextJar, runId, template, templateVersion: nextContract.body.data.templateVersion };
    }

    const finishRun = await apiJson(`/api/run/${runId}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ status: 'ABANDONED' })
    });
    nextJar = finishRun.jar;
  }
  throw new Error('failed to acquire survive contract');
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  const survive = await startRunWithSurviveContract(jar, 'e2e-score-seed');
  jar = survive.jar;
  const template = survive.template;
  const templateVersion = survive.templateVersion;
  const templateId = template.id;
  const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);

  {
    const runId = survive.runId;

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-score' }, templateVersion })
    });
    jar = attemptStart.jar;
    const attemptId = attemptStart.body.data.id;

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-score-no-trade'] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }
    if (finish.body.data.passed !== false) {
      throw new Error(`expected passed=false for no-trade survive, got ${JSON.stringify(finish.body.data)}`);
    }
    const explain = finish.body.data.scoreBreakdown?.explain || {};
    if (Number(explain.trades) !== 0) {
      throw new Error(`expected trades=0, got ${JSON.stringify(explain)}`);
    }
  }

  {
    const run = await startRunWithSurviveContract(jar, 'e2e-score-violation');
    jar = run.jar;
    const runId = run.runId;
    const t = run.template;
    const tVersion = run.templateVersion;
    const tId = t.id;
    const tMaxLev = clampInt(t?.constraints?.maxLeverage, 1, 200, 1);

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${tId}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-score' }, templateVersion: tVersion })
    });
    jar = attemptStart.jar;
    const attemptId = attemptStart.body.data.id;

    const bad = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: tMaxLev + 1 })
    });
    jar = bad.jar;
    if (bad.res.status !== 400) {
      throw new Error(`expected leverage constraint error, got ${bad.res.status} ${JSON.stringify(bad.body)}`);
    }

    const open = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: tMaxLev })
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

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-score-violation'] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }

    const breakdown = finish.body.data.scoreBreakdown || {};
    const explain = breakdown.explain || {};
    if (!(Number(explain.violationsCount) >= 1)) {
      throw new Error(`expected violationsCount>=1, got ${JSON.stringify(explain)}`);
    }
    if (!(Number(breakdown.violations) > 0)) {
      throw new Error(`expected violations penalty >0, got ${JSON.stringify(breakdown)}`);
    }
  }

  console.log('[Run Score Breakdown E2E] PASS');
})().catch((err) => {
  console.error('[Run Score Breakdown E2E] FAIL', err);
  process.exitCode = 1;
});
