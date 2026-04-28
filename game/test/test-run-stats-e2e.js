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

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  const stats = await apiJson('/api/run/stats', jar, { method: 'GET' });
  jar = stats.jar;
  if (!stats.res.ok || !stats.body?.success) {
    throw new Error(`run stats failed: ${stats.res.status} ${JSON.stringify(stats.body)}`);
  }

  const data = stats.body.data;
  if (!data || typeof data !== 'object') throw new Error(`run stats invalid: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.runsTotal))) throw new Error(`run stats missing runsTotal: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.runsToday))) throw new Error(`run stats missing runsToday: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.streakNoLiquidation))) throw new Error(`run stats missing streakNoLiquidation: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.streakNoViolation))) throw new Error(`run stats missing streakNoViolation: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.streakA))) throw new Error(`run stats missing streakA: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.streakLowFreq))) throw new Error(`run stats missing streakLowFreq: ${JSON.stringify(data)}`);

  console.log('[Run Stats E2E] PASS');
})().catch((err) => {
  console.error('[Run Stats E2E] FAIL', err);
  process.exitCode = 1;
});

