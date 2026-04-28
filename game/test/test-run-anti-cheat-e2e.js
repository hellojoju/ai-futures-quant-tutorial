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

async function startRunAndDealContract(jar, seed) {
  const runStart = await apiJson('/api/run/start', jar, {
    method: 'POST',
    body: JSON.stringify({ seed, difficulty: 'rookie', metadata: { source: 'e2e-anti-cheat' } })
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
  return { jar, runId, template, templateId, templateVersion };
}

async function startRunWithSurviveContract(jar, seedPrefix) {
  let nextJar = jar;
  for (let i = 0; i < 40; i += 1) {
    const pack = await startRunAndDealContract(nextJar, `${seedPrefix}-${i}`);
    nextJar = pack.jar;
    const objectiveType = String(pack.template?.objective?.type || 'survive');
    if (objectiveType === 'survive') return { ...pack, jar: nextJar };
    const end = await apiJson(`/api/run/${pack.runId}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ status: 'ABANDONED' })
    });
    nextJar = end.jar;
  }
  throw new Error('failed to acquire survive contract for anti-cheat');
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  {
    const cookie = cookieHeader(jar);
    const payload1 = { seed: 'e2e-double-run', difficulty: 'rookie', metadata: { source: 'e2e-anti-cheat' } };
    const payload2 = { seed: 'e2e-double-run-2', difficulty: 'rookie', metadata: { source: 'e2e-anti-cheat' } };
    const [r1, r2] = await Promise.all([
      fetch(`${BASE_URL}/api/run/start`, {
        method: 'POST',
        redirect: 'manual',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(payload1)
      }),
      fetch(`${BASE_URL}/api/run/start`, {
        method: 'POST',
        redirect: 'manual',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(payload2)
      })
    ]);
    const [j1, j2] = await Promise.all([r1.json().catch(() => null), r2.json().catch(() => null)]);
    const ok = [ { res: r1, body: j1 }, { res: r2, body: j2 } ].filter((x) => x.res.ok && x.body?.success);
    const conflicts = [ { res: r1, body: j1 }, { res: r2, body: j2 } ].filter((x) => x.res.status === 409);
    if (ok.length !== 1 || conflicts.length !== 1) {
      throw new Error(`expected one ok and one 409, got r1=${r1.status} r2=${r2.status} j1=${JSON.stringify(j1)} j2=${JSON.stringify(j2)}`);
    }

    const runId = ok[0].body.data.id;
    const finish = await apiJson(`/api/run/${runId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ status: 'ABANDONED', score: 100, grade: 'S', summary: { avg: 100 } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`finish run failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }
    if (Number(finish.body.data.score) !== 0 || String(finish.body.data.grade) !== 'D') {
      throw new Error(`expected server computed score=0 grade=D, got ${JSON.stringify(finish.body.data)}`);
    }
  }

  {
    const runStart = await apiJson('/api/run/start', jar, {
      method: 'POST',
      body: JSON.stringify({ seed: 'e2e-contract-start-abuse', difficulty: 'rookie', metadata: { source: 'e2e-anti-cheat' } })
    });
    jar = runStart.jar;
    const runId = runStart.body.data.id;

    const badStart = await apiJson(`/api/run/${runId}/contract/contract_fake/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-anti-cheat' }, templateVersion: null })
    });
    if (badStart.res.status !== 400) {
      throw new Error(`expected 400 on start without deal, got ${badStart.res.status} ${JSON.stringify(badStart.body)}`);
    }

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    const templateId = nextContract.body.data.template.id;
    const templateVersion = nextContract.body.data.templateVersion;

    const mismatch = await apiJson(`/api/run/${runId}/contract/contract_fake/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-anti-cheat' }, templateVersion })
    });
    if (mismatch.res.status !== 400) {
      throw new Error(`expected 400 on mismatch template, got ${mismatch.res.status} ${JSON.stringify(mismatch.body)}`);
    }

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-anti-cheat' }, templateVersion })
    });
    jar = attemptStart.jar;
    if (!attemptStart.res.ok || !attemptStart.body?.success) {
      throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
    }
    const attemptId = attemptStart.body.data.id;

    const forged = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({
        passed: true,
        score: 100,
        grade: 'S',
        runtimeSummary: { violations: [] },
        scoreBreakdown: { objective: 100, risk: 0, execution: 0, buildFit: 0, violations: 0, total: 100, explain: { trades: 999, pnl: 99999, drawdownApprox: 0, liquidated: false, hadStopLoss: true, violationsCount: 0, notes: ['forged'] } }
      })
    });
    jar = forged.jar;
    if (!forged.res.ok || !forged.body?.success) {
      throw new Error(`finish attempt failed: ${forged.res.status} ${JSON.stringify(forged.body)}`);
    }
    if (forged.body.data.grade === 'S' && forged.body.data.passed === true) {
      throw new Error(`expected server override of forged result, got ${JSON.stringify(forged.body.data)}`);
    }
    if (forged.body.data?.scoreBreakdown?.explain?.trades === 999 || forged.body.data?.scoreBreakdown?.explain?.pnl === 99999) {
      throw new Error(`expected server override of forged explain, got ${JSON.stringify(forged.body.data?.scoreBreakdown?.explain)}`);
    }

    await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'ABANDONED' }) });
  }

  {
    const run = await startRunWithSurviveContract(jar, 'e2e-forge-survive');
    jar = run.jar;
    const { runId, templateId, templateVersion } = run;

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-anti-cheat' }, templateVersion })
    });
    jar = attemptStart.jar;
    const attemptId = attemptStart.body.data.id;

    const forged = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ passed: true, score: 100, grade: 'S', scoreBreakdown: { explain: { trades: 999, pnl: 99999, drawdownApprox: 0, liquidated: false, hadStopLoss: true, violationsCount: 0, notes: ['forged'] } } })
    });
    jar = forged.jar;
    if (!forged.res.ok || !forged.body?.success) {
      throw new Error(`finish attempt failed: ${forged.res.status} ${JSON.stringify(forged.body)}`);
    }
    if (forged.body.data.passed !== false) {
      throw new Error(`expected survive no-trade to fail despite forged passed, got ${JSON.stringify(forged.body.data)}`);
    }
    if (String(forged.body.data.grade) === 'S' || Number(forged.body.data.score) >= 95) {
      throw new Error(`expected server computed non-S grade, got ${JSON.stringify(forged.body.data)}`);
    }

    await apiJson(`/api/run/${runId}/finish`, jar, { method: 'POST', body: JSON.stringify({ status: 'ABANDONED' }) });
  }

  console.log('[Run Anti Cheat E2E] PASS');
})().catch((err) => {
  console.error('[Run Anti Cheat E2E] FAIL', err);
  process.exitCode = 1;
});
