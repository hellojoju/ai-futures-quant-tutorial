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
    body: JSON.stringify({ seed: 'phase1-flow', difficulty: 'rookie', metadata: { source: 'phase1-e2e' } })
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
  const contractTemplate = nextContract.body.data.template;
  const contractDealId = nextContract.body.data.dealId;
  if (!contractTemplate?.id || !contractDealId) {
    throw new Error('next contract response invalid');
  }

  const attemptStart = await apiJson(`/api/run/${runId}/contract/${contractTemplate.id}/start`, jar, {
    method: 'POST',
    body: JSON.stringify({ params: { from: 'phase1-e2e' }, templateVersion: nextContract.body.data.templateVersion })
  });
  jar = attemptStart.jar;
  if (!attemptStart.res.ok || !attemptStart.body?.success) {
    throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
  }
  const attemptId = attemptStart.body.data.id;

  const attemptFinish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({
      passed: true,
      score: 88,
      grade: 'A',
      scoreBreakdown: {
        objective: 50,
        risk: 25,
        execution: 10,
        buildFit: 3,
        total: 88,
        explain: { maxDrawdown: 12, trades: 2, hadStopLoss: true, liquidated: false, notes: ['phase1'] }
      },
      runtimeSummary: { trace: 'phase1' }
    })
  });
  jar = attemptFinish.jar;
  if (!attemptFinish.res.ok || !attemptFinish.body?.success) {
    throw new Error(`attempt finish failed: ${attemptFinish.res.status} ${JSON.stringify(attemptFinish.body)}`);
  }

  const choice1 = await apiJson(`/api/run/${runId}/next-choice`, jar, {
    method: 'POST',
    body: JSON.stringify({ attemptId })
  });
  jar = choice1.jar;
  if (!choice1.res.ok || !choice1.body?.success) {
    throw new Error(`next choice failed: ${choice1.res.status} ${JSON.stringify(choice1.body)}`);
  }
  const choice2 = await apiJson(`/api/run/${runId}/next-choice`, jar, {
    method: 'POST',
    body: JSON.stringify({ attemptId })
  });
  jar = choice2.jar;
  if (!choice2.res.ok || !choice2.body?.success) {
    throw new Error(`next choice repeat failed: ${choice2.res.status} ${JSON.stringify(choice2.body)}`);
  }

  if (choice1.body.data.dealId !== choice2.body.data.dealId) {
    throw new Error('choice dealId should be stable');
  }

  const dealId = choice1.body.data.dealId;
  const items = choice1.body.data.items;
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('choice items empty');
  }

  const pick = items[0];
  const pickRes = await apiJson(`/api/run/${runId}/choice`, jar, {
    method: 'POST',
    body: JSON.stringify({ cardId: pick.cardId, cardType: pick.cardType, level: pick.level, source: 'phase1-e2e', dealId })
  });
  jar = pickRes.jar;
  if (!pickRes.res.ok || !pickRes.body?.success) {
    throw new Error(`pick failed: ${pickRes.res.status} ${JSON.stringify(pickRes.body)}`);
  }

  const runFinish = await apiJson(`/api/run/${runId}/finish`, jar, {
    method: 'POST',
    body: JSON.stringify({ score: 88, grade: 'A', summary: { attempts: 1, picked: pick.cardId }, status: 'FINISHED' })
  });
  jar = runFinish.jar;
  if (!runFinish.res.ok || !runFinish.body?.success) {
    throw new Error(`run finish failed: ${runFinish.res.status} ${JSON.stringify(runFinish.body)}`);
  }

  console.log('[Run Contract Flow E2E] PASS', { runId, contractDealId, dealId, attemptId, picked: pick.cardId });
})().catch((err) => {
  console.error('[Run Contract Flow E2E] FAIL', err);
  process.exitCode = 1;
});

