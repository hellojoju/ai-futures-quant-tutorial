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

  const profile = await apiJson('/api/run/profile', jar, { method: 'GET' });
  jar = profile.jar;
  if (!profile.res.ok || !profile.body?.success) {
    throw new Error(`profile failed: ${profile.res.status} ${JSON.stringify(profile.body)}`);
  }

  const data = profile.body.data;
  if (!data || typeof data !== 'object') throw new Error(`profile invalid: ${JSON.stringify(data)}`);
  if (!data.bestWeekStability || typeof data.bestWeekStability !== 'object') throw new Error(`profile missing bestWeekStability: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.bestNoViolationStreak))) throw new Error(`profile missing bestNoViolationStreak: ${JSON.stringify(data)}`);
  if (!Number.isFinite(Number(data.bestNoLiquidationStreak))) throw new Error(`profile missing bestNoLiquidationStreak: ${JSON.stringify(data)}`);
  if (!data.styleDistributionLast10 || typeof data.styleDistributionLast10 !== 'object') throw new Error(`profile missing styleDistributionLast10: ${JSON.stringify(data)}`);
  if (!Array.isArray(data.mistakeTop)) throw new Error(`profile missing mistakeTop: ${JSON.stringify(data)}`);
  if (!('bestFinale' in data)) throw new Error(`profile missing bestFinale: ${JSON.stringify(data)}`);
  if (!Array.isArray(data.recentRuns)) throw new Error(`profile missing recentRuns: ${JSON.stringify(data)}`);

  console.log('[Run Profile E2E] PASS');
})().catch((err) => {
  console.error('[Run Profile E2E] FAIL', err);
  process.exitCode = 1;
});
