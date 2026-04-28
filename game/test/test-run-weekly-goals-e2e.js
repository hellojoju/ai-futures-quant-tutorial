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

  const weekly = await apiJson('/api/run/weekly-goals', jar, { method: 'GET' });
  jar = weekly.jar;
  if (!weekly.res.ok || !weekly.body?.success) {
    throw new Error(`weekly goals failed: ${weekly.res.status} ${JSON.stringify(weekly.body)}`);
  }
  if (!Array.isArray(weekly.body.data?.goals) || weekly.body.data.goals.length < 6) {
    throw new Error(`weekly goals invalid: ${JSON.stringify(weekly.body.data)}`);
  }
  if (!Number.isFinite(Number(weekly.body.data?.summary?.runsWeek))) {
    throw new Error(`weekly goals summary invalid: ${JSON.stringify(weekly.body.data)}`);
  }

  console.log('[Run Weekly Goals E2E] PASS');
})().catch((err) => {
  console.error('[Run Weekly Goals E2E] FAIL', err);
  process.exitCode = 1;
});

