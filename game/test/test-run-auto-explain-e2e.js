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
    body: JSON.stringify({ seed: 'auto-explain', difficulty: 'rookie', metadata: { source: 'e2e-auto' } })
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
  const constraints = nextContract.body.data.template?.constraints || {};
  const maxLeverage = Number.isFinite(Number(constraints.maxLeverage)) ? Number(constraints.maxLeverage) : 1;
  const leverage = Math.max(1, Math.floor(maxLeverage));

  const startAttempt = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'auto-explain' }, templateVersion: nextContract.body.data.templateVersion })
  });
  jar = startAttempt.jar;
  if (!startAttempt.res.ok || !startAttempt.body?.success) {
    throw new Error(`attempt start failed: ${startAttempt.res.status} ${JSON.stringify(startAttempt.body)}`);
  }
  const attemptId = startAttempt.body.data.id;

  const price = await apiJson('/api/trading/price/RB0', jar, { method: 'GET' });
  jar = price.jar;
  if (!price.res.ok || !price.body?.success) {
    throw new Error(`price missing: ${price.res.status} ${JSON.stringify(price.body)}`);
  }

  const open = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage })
  });
  jar = open.jar;
  if (!open.res.ok || !open.body?.success) {
    throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
  }

  const close = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage })
  });
  jar = close.jar;
  if (!close.res.ok || !close.body?.success) {
    throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
  }

  const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({
      passed: true,
      score: 88,
      grade: 'A',
      scoreBreakdown: { objective: 50, risk: 25, execution: 10, buildFit: 3, total: 88 }
    })
  });
  jar = finishAttempt.jar;
  if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
    throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
  }

  const explain = finishAttempt.body.data.scoreBreakdown?.explain || {};
  if (!(Number(explain.trades) > 0)) {
    throw new Error(`auto explain trades invalid: ${JSON.stringify(explain)}`);
  }
  if (!Number.isFinite(Number(explain.pnl))) {
    throw new Error(`auto explain pnl invalid: ${JSON.stringify(explain)}`);
  }

  console.log('[Run Auto Explain E2E] PASS', { runId, attemptId, trades: explain.trades, pnl: explain.pnl });
})().catch((err) => {
  console.error('[Run Auto Explain E2E] FAIL', err);
  process.exitCode = 1;
});
