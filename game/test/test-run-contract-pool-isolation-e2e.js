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

async function startRun(jar, metadata) {
  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: `e2e-pool-${Date.now()}`, difficulty: 'rookie', metadata })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  return { jar, runId: runStart.body.data.id };
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  {
    const run = await startRun(jar, { source: 'e2e-pool-alpha' });
    jar = run.jar;
    const runId = run.runId;

    for (let i = 0; i < 5; i += 1) {
      const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
      jar = next.jar;
      if (!next.res.ok || !next.body?.success) {
        throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
      }
      const t = next.body.data.template;
      if (t.stage != null || t.drama != null) {
        throw new Error(`alpha run should not receive staged templates, got ${JSON.stringify(t)}`);
      }

      const attemptStart = await apiJson(`/api/run/${runId}/contract/${t.id}/start`, jar, {
        method: 'POST',
        body: JSON.stringify({ params: { source: 'e2e-pool' }, templateVersion: next.body.data.templateVersion })
      });
      jar = attemptStart.jar;
      const attemptId = attemptStart.body.data.id;
      const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, { method: 'POST', body: JSON.stringify({}) });
      jar = finish.jar;
      if (!finish.res.ok || !finish.body?.success) {
        throw new Error(`attempt finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
      }
      await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'ABANDONED' }) });
      break;
    }
  }

  {
    const run = await startRun(jar, { mode: 'beta', source: 'e2e-pool-beta' });
    jar = run.jar;
    const runId = run.runId;

    const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = next.jar;
    if (!next.res.ok || !next.body?.success) {
      throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
    }
    const t = next.body.data.template;
    if (t.stage == null || t.drama == null) {
      throw new Error(`beta run should receive staged templates, got ${JSON.stringify(t)}`);
    }
  }

  console.log('[Run Contract Pool Isolation E2E] PASS');
})().catch((err) => {
  console.error('[Run Contract Pool Isolation E2E] FAIL', err);
  process.exitCode = 1;
});
