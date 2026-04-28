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
    body: JSON.stringify({ seed: 'e2e-beta-structure', difficulty: 'rookie', metadata: { mode: 'beta', source: 'e2e-beta' } })
  });
  jar = runStart.jar;
  if (!runStart.res.ok || !runStart.body?.success) {
    throw new Error(`run start failed: ${runStart.res.status} ${JSON.stringify(runStart.body)}`);
  }
  const runId = runStart.body.data.id;

  const kinds = [];
  const stages = [];
  const dramas = [];

  for (let i = 1; i <= 4; i += 1) {
    const next = await apiJson(`/api/run/${runId}/next-contract`, jar, { method: 'GET' });
    jar = next.jar;
    if (!next.res.ok || !next.body?.success) {
      throw new Error(`next contract failed: ${next.res.status} ${JSON.stringify(next.body)}`);
    }
    const template = next.body.data.template;
    kinds.push(String(template.kind));
    stages.push(Number(template.stage));
    dramas.push(String(template.drama || ''));

    const attemptStart = await apiJson(`/api/run/${runId}/contract/${template.id}/start`, jar, {
      method: 'POST',
      body: JSON.stringify({ params: { source: 'e2e-beta' }, templateVersion: next.body.data.templateVersion })
    });
    jar = attemptStart.jar;
    if (!attemptStart.res.ok || !attemptStart.body?.success) {
      throw new Error(`attempt start failed: ${attemptStart.res.status} ${JSON.stringify(attemptStart.body)}`);
    }
    const attemptId = attemptStart.body.data.id;

    const finish = await apiJson(`/api/run/${runId}/contract/${attemptId}/finish`, jar, {
      method: 'POST',
      body: JSON.stringify({ scoreBreakdown: { explain: { notes: ['beta-structure'] } } })
    });
    jar = finish.jar;
    if (!finish.res.ok || !finish.body?.success) {
      throw new Error(`attempt finish failed: ${finish.res.status} ${JSON.stringify(finish.body)}`);
    }
    const rs = finish.body.data.runtimeSummary;
    const bd = finish.body.data.scoreBreakdown;
    if (!rs?.postmortem?.lines || rs.postmortem.lines.length !== 3) {
      throw new Error(`missing postmortem: ${JSON.stringify(rs)}`);
    }
    if (!rs?.style?.primaryStyleId || !rs?.style?.failureTag) {
      throw new Error(`missing style summary: ${JSON.stringify(rs?.style)}`);
    }
    if (String(template.kind) === 'EVENT' && String(template.drama) === 'shock') {
      const exec = Number(bd?.execution || 0);
      if (!(exec >= 5)) {
        throw new Error(`expected shock EVENT execution >= 5, got ${exec} breakdown=${JSON.stringify(bd)}`);
      }
    }
    const label = template.drama === 'setup'
      ? '立打法'
      : template.drama === 'temptation'
          ? '诱惑'
          : template.drama === 'shock'
              ? '冲击'
              : template.drama === 'finale'
                  ? '毕业考'
                  : null;
    if (label && !String(rs.postmortem.lines[1] || '').includes(`本关：${label}`)) {
      throw new Error(`expected postmortem line2 include 本关：${label}, got ${JSON.stringify(rs.postmortem.lines)}`);
    }
  }

  const expectedKinds = ['CONTRACT', 'CONTRACT', 'EVENT', 'CONTRACT'];
  const expectedStages = [1, 2, 3, 4];
  const expectedDramas = ['setup', 'temptation', 'shock', 'finale'];

  if (kinds.join(',') !== expectedKinds.join(',')) {
    throw new Error(`beta kinds mismatch: got=${kinds.join(',')} expected=${expectedKinds.join(',')}`);
  }
  if (stages.join(',') !== expectedStages.join(',')) {
    throw new Error(`beta stages mismatch: got=${stages.join(',')} expected=${expectedStages.join(',')}`);
  }
  if (dramas.join(',') !== expectedDramas.join(',')) {
    throw new Error(`beta dramas mismatch: got=${dramas.join(',')} expected=${expectedDramas.join(',')}`);
  }

  console.log('[Run Beta Structure E2E] PASS');
})().catch((err) => {
  console.error('[Run Beta Structure E2E] FAIL', err);
  process.exitCode = 1;
});
