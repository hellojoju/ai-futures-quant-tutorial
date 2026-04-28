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

async function ensureNoRunningRun(jar) {
  let nextJar = jar;
  const history = await apiJson('/api/run/history?limit=1', nextJar, { method: 'GET' });
  nextJar = history.jar;
  if (!history.res.ok || !history.body?.success) return nextJar;
  const latest = Array.isArray(history.body.data) ? history.body.data[0] : null;
  if (latest && String(latest.status) === 'RUNNING') {
    const finish = await apiJson(`/api/run/${latest.id}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ status: 'ABANDONED' })
    });
    nextJar = finish.jar;
  }
  return nextJar;
}

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function pickNonAvoid(items, avoidIds) {
  const avoid = new Set((avoidIds || []).map((id) => String(id)));
  const hit = (items || []).find((i) => !avoid.has(String(i.cardId)));
  return hit || (items || [])[0] || null;
}

async function acquireCard({ jar, runId, targetCardId, avoidCardIds }) {
  let nextJar = jar;
  for (let i = 0; i < 10; i += 1) {
    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, nextJar, { method: 'GET' });
    nextJar = nextContract.jar;
    if (!nextContract.res.ok || !nextContract.body?.success) {
      throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
    }
    const templateId = nextContract.body.data.template.id;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-card-effects' }, templateVersion })
    });
    nextJar = startAttempt.jar;
    if (!startAttempt.res.ok || !startAttempt.body?.success) {
      throw new Error(`attempt start failed: ${startAttempt.res.status} ${JSON.stringify(startAttempt.body)}`);
    }
    const attemptId = startAttempt.body.data.id;

    const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-card-effects'] } } })
    });
    nextJar = finishAttempt.jar;
    if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
      throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
    }

    const choice = await apiJson(`/api/run/${runId}/next-choice`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ attemptId })
    });
    nextJar = choice.jar;
    if (!choice.res.ok || !choice.body?.success) {
      throw new Error(`next choice failed: ${choice.res.status} ${JSON.stringify(choice.body)}`);
    }

    const items = choice.body.data.items;
    const dealId = choice.body.data.dealId;
    const hit = (items || []).find((item) => String(item.cardId) === String(targetCardId)) || null;
    const pick = hit || pickNonAvoid(items, avoidCardIds);
    if (!pick) {
      throw new Error('choice empty');
    }

    const pickRes = await apiJson(`/api/run/${runId}/choice`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ cardId: pick.cardId, cardType: pick.cardType, level: pick.level, source: 'e2e-card-effects', dealId })
    });
    nextJar = pickRes.jar;
    if (!pickRes.res.ok || !pickRes.body?.success) {
      throw new Error(`pick failed: ${pickRes.res.status} ${JSON.stringify(pickRes.body)}`);
    }

    if (String(pick.cardId) === String(targetCardId)) {
      return { jar: nextJar };
    }
  }

  throw new Error(`failed to acquire card: ${targetCardId}`);
}

async function newRun(jar, seed) {
  const nextJar = await ensureNoRunningRun(jar);
  const runStart = await apiJson('/api/run/start', nextJar, {
    method: 'POST',
    body: JSON.stringify({ seed, difficulty: 'rookie', metadata: { source: 'e2e-card-effects' } })
  });
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  return { jar: runStart.jar, runId: runStart.body.data.id };
}

async function acquireCardInFreshRun({ jar, seedPrefix, targetCardId }) {
  let nextJar = jar;
  for (let i = 0; i < 60; i += 1) {
    const run = await newRun(nextJar, `${seedPrefix}-${i}`);
    nextJar = run.jar;
    const runId = run.runId;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, nextJar, { method: 'GET' });
    nextJar = nextContract.jar;
    if (!nextContract.res.ok || !nextContract.body?.success) {
      throw new Error(`next contract failed: ${nextContract.res.status} ${JSON.stringify(nextContract.body)}`);
    }
    const templateId = nextContract.body.data.template.id;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${templateId}/start`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-card-effects' }, templateVersion })
    });
    nextJar = startAttempt.jar;
    if (!startAttempt.res.ok || !startAttempt.body?.success) {
      throw new Error(`attempt start failed: ${startAttempt.res.status} ${JSON.stringify(startAttempt.body)}`);
    }
    const attemptId = startAttempt.body.data.id;

    const finishAttempt = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ passed: null, scoreBreakdown: { explain: { notes: ['e2e-card-effects'] } } })
    });
    nextJar = finishAttempt.jar;
    if (!finishAttempt.res.ok || !finishAttempt.body?.success) {
      throw new Error(`attempt finish failed: ${finishAttempt.res.status} ${JSON.stringify(finishAttempt.body)}`);
    }

    const choice = await apiJson(`/api/run/${runId}/next-choice`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ attemptId })
    });
    nextJar = choice.jar;
    if (!choice.res.ok || !choice.body?.success) {
      throw new Error(`next choice failed: ${choice.res.status} ${JSON.stringify(choice.body)}`);
    }

    const items = choice.body.data.items;
    const dealId = choice.body.data.dealId;
    const hit = (items || []).find((item) => String(item.cardId) === String(targetCardId)) || null;
    if (!hit) continue;

    const pickRes = await apiJson(`/api/run/${runId}/choice`, nextJar, {
      method: 'POST',
      body: JSON.stringify({ cardId: hit.cardId, cardType: hit.cardType, level: hit.level, source: 'e2e-card-effects', dealId })
    });
    nextJar = pickRes.jar;
    if (!pickRes.res.ok || !pickRes.body?.success) {
      throw new Error(`pick failed: ${pickRes.res.status} ${JSON.stringify(pickRes.body)}`);
    }

    return { jar: nextJar, runId };
  }
  throw new Error(`failed to acquire card in fresh run: ${targetCardId}`);
}

(async () => {
  let jar = new Map();

  const guest = await apiJson('/api/auth/guest', jar, { method: 'POST', body: JSON.stringify({}) });
  jar = guest.jar;
  if (!guest.res.ok || !guest.body?.success) {
    throw new Error(`guest session failed: ${guest.res.status} ${JSON.stringify(guest.body)}`);
  }

  {
    const acquired = await acquireCardInFreshRun({ jar, seedPrefix: 'e2e-trend-filter', targetCardId: 'mod_trend_filter' });
    jar = acquired.jar;
    const runId = acquired.runId;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    const template = nextContract.body.data.template;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-trend-filter' }, templateVersion })
    });
    jar = startAttempt.jar;

    const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);
    const bad = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'SHORT', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: Math.min(2, maxLev) })
    });
    if (bad.res.status !== 400 || bad.body?.error !== 'Run 合同限制：趋势过滤限制方向') {
      throw new Error(`expected trend filter fail, got ${bad.res.status} ${JSON.stringify(bad.body)}`);
    }

    const ok = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: Math.min(2, maxLev) })
    });
    jar = ok.jar;
    if (!ok.res.ok || !ok.body?.success) {
      throw new Error(`expected open ok, got ${ok.res.status} ${JSON.stringify(ok.body)}`);
    }

    const close = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: Math.min(2, maxLev) })
    });
    jar = close.jar;
    if (!close.res.ok || !close.body?.success) {
      throw new Error(`expected close ok, got ${close.res.status} ${JSON.stringify(close.body)}`);
    }
  }

  {
    const acquired = await acquireCardInFreshRun({ jar, seedPrefix: 'e2e-volatility-guard', targetCardId: 'mod_volatility_guard' });
    jar = acquired.jar;
    const runId = acquired.runId;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    const template = nextContract.body.data.template;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-volatility-guard' }, templateVersion })
    });
    jar = startAttempt.jar;

    const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);

    const bad = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'I0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: Math.min(2, maxLev) })
    });
    if (bad.res.status !== 400 || bad.body?.error !== 'Run 合同限制：波动过高，已锁杠杆') {
      throw new Error(`expected volatility guard fail, got ${bad.res.status} ${JSON.stringify(bad.body)}`);
    }

    const ok = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'I0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: 1 })
    });
    jar = ok.jar;
    if (!ok.res.ok || !ok.body?.success) {
      throw new Error(`expected open ok, got ${ok.res.status} ${JSON.stringify(ok.body)}`);
    }

    const close = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'I0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: 1 })
    });
    jar = close.jar;
    if (!close.res.ok || !close.body?.success) {
      throw new Error(`expected close ok, got ${close.res.status} ${JSON.stringify(close.body)}`);
    }
  }

  {
    const acquired = await acquireCardInFreshRun({ jar, seedPrefix: 'e2e-tactic-flatten', targetCardId: 'tac_flatten_all' });
    jar = acquired.jar;
    const runId = acquired.runId;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    const template = nextContract.body.data.template;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-tactic-flatten' }, templateVersion })
    });
    jar = startAttempt.jar;

    const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);
    const open = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: Math.min(2, maxLev) })
    });
    jar = open.jar;
    if (!open.res.ok || !open.body?.success) {
      throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
    }

    const tactic = await apiJson(`/api/run/${runId}/tactic/execute`, jar, {
      method: 'POST',
      body: JSON.stringify({ tacticId: 'tac_flatten_all', requestId: `tactic-${Date.now()}` })
    });
    jar = tactic.jar;
    if (!tactic.res.ok || !tactic.body?.success) {
      throw new Error(`tactic failed: ${tactic.res.status} ${JSON.stringify(tactic.body)}`);
    }

    const positions = await apiJson('/api/trading/positions', jar, { method: 'GET' });
    jar = positions.jar;
    if (!positions.res.ok || !positions.body?.success) {
      throw new Error(`positions failed: ${positions.res.status} ${JSON.stringify(positions.body)}`);
    }

    const openPositions = Array.isArray(positions.body.data) ? positions.body.data : [];
    if (openPositions.length !== 0) {
      throw new Error(`expected no positions after flatten, got ${JSON.stringify(openPositions)}`);
    }
  }

  {
    const acquired = await acquireCardInFreshRun({ jar, seedPrefix: 'e2e-breath', targetCardId: 'mod_breath' });
    jar = acquired.jar;
    const runId = acquired.runId;

    const nextContract = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = nextContract.jar;
    const template = nextContract.body.data.template;
    const templateVersion = nextContract.body.data.templateVersion;

    const startAttempt = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-breath' }, templateVersion })
    });
    jar = startAttempt.jar;

    const maxLev = clampInt(template?.constraints?.maxLeverage, 1, 200, 1);
    const lev = Math.min(2, maxLev);

    for (let i = 0; i < 2; i += 1) {
      const open = await apiJson('/api/trading/order', jar, {
        method: 'POST',
        body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: lev })
      });
      jar = open.jar;
      if (!open.res.ok || !open.body?.success) {
        throw new Error(`open failed: ${open.res.status} ${JSON.stringify(open.body)}`);
      }

      const close = await apiJson('/api/trading/order', jar, {
        method: 'POST',
        body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'CLOSE', type: 'MARKET', quantity: 1, leverage: lev })
      });
      jar = close.jar;
      if (!close.res.ok || !close.body?.success) {
        throw new Error(`close failed: ${close.res.status} ${JSON.stringify(close.body)}`);
      }
    }

    const blocked = await apiJson('/api/trading/order', jar, {
      method: 'POST',
      body: JSON.stringify({ code: 'RB0', direction: 'LONG', action: 'OPEN', type: 'MARKET', quantity: 1, leverage: lev })
    });
    if (blocked.res.status !== 400 || blocked.body?.error !== 'Run 合同限制：冷静期内禁止下单') {
      throw new Error(`expected breath cooldown, got ${blocked.res.status} ${JSON.stringify(blocked.body)}`);
    }
  }

  console.log('[Run Card Effects E2E] PASS');
})().catch((err) => {
  console.error('[Run Card Effects E2E] FAIL', err);
  process.exitCode = 1;
});
