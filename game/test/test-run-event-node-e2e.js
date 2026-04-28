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

  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed: 'event-node', difficulty: 'rookie', metadata: { source: 'e2e-event' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;

  async function finishOneAttempt() {
    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    if (!nextContract.res.ok || !nextContract.body?.success) {
      throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
    }

    const template = nextContract.body.data.template;
    const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'event-node' }, templateVersion: nextContract.body.data.templateVersion })
    });
    jar = attemptStart.jar;
    if (!attemptStart.res.ok || !attemptStart.body?.success) {
      throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
    }
    const attemptId = attemptStart.body.data.id;

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['event-node'] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`attempt finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }

    const choice = await apiJson(`/api/run/${runId}/next-choice`, jar, { method: 'POST', body: JSON.stringify({ attemptId }) });
    jar = choice.jar;
    if (!choice.res.ok || !choice.body?.success) {
      throw new Error(`next choice failed: ${choice.res.status} ${JSON.stringify(choice.body)}`);
    }
    const dealId = choice.body.data.dealId;
    const pick = choice.body.data.items[0];
    const pickRes = await apiJson(`/api/run/${runId}/choice`, jar, {
      method: 'POST',
      body: JSON.stringify({ cardId: pick.cardId, cardType: pick.cardType, level: pick.level, source: 'event-node', dealId })
    });
    jar = pickRes.jar;
    if (!pickRes.res.ok || !pickRes.body?.success) {
      throw new Error(`pick failed: ${pickRes.res.status} ${JSON.stringify(pickRes.body)}`);
    }
  }

  await finishOneAttempt();
  await finishOneAttempt();

  const nextAfter2 = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
  jar = nextAfter2.jar;
  if (!nextAfter2.res.ok || !nextAfter2.body?.success) {
    throw new Error(`next contract after2 failed: ${nextAfter2.res.status} ${JSON.stringify(nextAfter2.body)}`);
  }
  const kind = String(nextAfter2.body.data.template?.kind || 'CONTRACT');
  if (kind !== 'EVENT') {
    throw new Error(`expected EVENT at node, got ${kind}`);
  }

  console.log('[Run Event Node E2E] PASS', { runId, kind });
})().catch((err) => {
  console.error('[Run Event Node E2E] FAIL', err);
  process.exitCode = 1;
});

