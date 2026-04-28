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
    body: JSON.stringify({ seed: 'run-live-constraints', difficulty: 'rookie', metadata: { source: 'e2e-live-constraints' } })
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

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { source: 'e2e-live-constraints' }, templateVersion: nextContract.body.data.templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) {
    throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  }

  const maxLeverage = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);
  const maxQuantity = clampInt(template?.constraints?.maxQuantity, 1, 999999, 1);

  const leverageFail = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: maxLeverage + 1 })
  });
  if (leverageFail.res.status !== 400 || leverageFail.body?.error !== 'Run 合同限制：杠杆超上限') {
    throw new Error(`expected leverage fail, got ${leverageFail.res.status} ${JSON.stringify(leverageFail.body)}`);
  }

  const qtyFail = await apiJson('/api/trading/order', jar, {
    method: 'POST',
    body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: maxQuantity + 1, leverage: maxLeverage })
  });
  if (qtyFail.res.status !== 400 || qtyFail.body?.error !== 'Run 合同限制：手数超上限') {
    throw new Error(`expected quantity fail, got ${qtyFail.res.status} ${JSON.stringify(qtyFail.body)}`);
  }

  console.log('[Run Live Constraints E2E] PASS', { runId, templateId, maxLeverage, maxQuantity });
})().catch((err) => {
  console.error('[Run Live Constraints E2E] FAIL', err);
  process.exitCode = 1;
});

