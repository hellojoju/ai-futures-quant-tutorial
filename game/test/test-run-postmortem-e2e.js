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
    body: JSON.stringify({ seed: 'e2e-postmortem', difficulty: 'rookie', metadata: { source: 'e2e-postmortem' } })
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
  const template = nextContract.body.data.template;
  const templateId = template.id;
  const templateVersion = nextContract.body.data.templateVersion;
  const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-postmortem' }, templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) {
    throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  }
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

  const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-postmortem'] } } })
  });
  jar = finish.jar;
  if (!finish.res.ok || !finish.body?.success) {
    throw new Error(`finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
  }

  const postmortem = finish.body.data.runtimeSummary?.postmortem;
  if (!postmortem || typeof postmortem !== 'object') {
    throw new Error(`postmortem missing: ${JSON.stringify(finish.body.data.runtimeSummary)}`);
  }
  if (!Array.isArray(postmortem.lines) || postmortem.lines.length !== 3) {
    throw new Error(`postmortem lines invalid: ${JSON.stringify(postmortem)}`);
  }
  if (!Array.isArray(postmortem.recommendedCardIds)) {
    throw new Error(`postmortem recommendations invalid: ${JSON.stringify(postmortem)}`);
  }

  console.log('[Run Postmortem E2E] PASS');
})().catch((err) => {
  console.error('[Run Postmortem E2E] FAIL', err);
  process.exitCode = 1;
});
