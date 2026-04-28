const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3001';

async function apiJson(page, path, options = {}) {
  return page.evaluate(
    async ({ p, opts }) => {
      const response = await fetch(p, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...opts
      });
      let body = null;
      try {
        body = await response.json();
      } catch (_e) {
        body = null;
      }
      return {
        ok: response.ok,
        status: response.status,
        body
      };
    },
    { p: path, opts: options }
  );
}

async function waitForPrice(page, code, attempts = 20) {
  for (let i = 0; i < attempts; i += 1) {
    const resp = await apiJson(page, `/api/trading/price/${code}`);
    if (resp.ok && resp.body?.data?.price) return resp.body.data.price;
    await page.waitForTimeout(1000);
  }
  throw new Error(`等待行情超时: ${code}`);
}

async function initGuestSession(page, options = {}) {
  const { waitMs = 1200, waitPriceCode = null } = options;

  for (let i = 0; i < 2; i += 1) {
    try {
      await page.goto(`${BASE_URL}/api/health`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      break;
    } catch (e) {
      if (i === 1) throw e;
    }
  }
  await page.waitForTimeout(waitMs);

  const guest = await apiJson(page, '/api/auth/guest', { method: 'POST', body: JSON.stringify({}) });
  if (!guest.ok || !guest.body?.success) {
    throw new Error(`游客会话初始化失败: status=${guest.status}`);
  }

  const init = await apiJson(page, '/api/user');
  if (!init.ok || !init.body?.data) {
    throw new Error(`初始化用户失败: status=${init.status}`);
  }

  if (waitPriceCode) {
    await waitForPrice(page, waitPriceCode);
  }

  return init.body.data.id;
}

function nearlyEqual(a, b, epsilon = 1e-6) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= epsilon;
}

function buildSubmitPayload(questId) {
  return {
    answers: [
      {
        question: `concurrency-check-${questId}`,
        answer: '这是一次并发回归验证提交，用于验证幂等与冲突回滚语义。'
      }
    ],
    score: 85,
    grade: 'A',
    evaluation: {
      source: 'concurrency-e2e',
      canPromote: true
    },
    data: {
      questId,
      questType: 'concurrency'
    }
  };
}

async function concurrentQuestSubmit(page, questId) {
  const start = await apiJson(page, `/api/quest/${questId}/start`, { method: 'POST' });
  if (!start.ok || !start.body?.success) {
    throw new Error(`任务开始失败: questId=${questId}, status=${start.status}, body=${JSON.stringify(start.body)}`);
  }

  const key = `concurrency-quest-${questId}-${Date.now().toString(36)}`;
  const payload = buildSubmitPayload(questId);

  const [a, b] = await page.evaluate(
    async ({ p, reqKey, body }) => {
      async function send() {
        const response = await fetch(p, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'x-idempotency-key': reqKey
          },
          body: JSON.stringify(body)
        });
        const data = await response.json();
        return { ok: response.ok, status: response.status, body: data };
      }

      return Promise.all([send(), send()]);
    },
    { p: `/api/quest/${questId}/submit`, reqKey: key, body: payload }
  );

  if (!a.ok || !a.body?.success) {
    throw new Error(`并发提交 A 失败: status=${a.status}, body=${JSON.stringify(a.body)}`);
  }
  if (!b.ok || !b.body?.success) {
    throw new Error(`并发提交 B 失败: status=${b.status}, body=${JSON.stringify(b.body)}`);
  }

  const replayedCount = [a.body.replayed, b.body.replayed].filter(Boolean).length;
  if (replayedCount < 1) {
    throw new Error(`并发任务提交未出现重放: a=${a.body.replayed}, b=${b.body.replayed}`);
  }

  const user = await apiJson(page, '/api/user');
  if (!user.ok || !user.body?.data) {
    throw new Error(`读取用户失败: status=${user.status}`);
  }

  const completed = new Set(user.body.data.tasks?.completed || []);
  if (!completed.has(questId)) {
    throw new Error(`并发提交后任务未完成: questId=${questId}, completed=${JSON.stringify([...completed])}`);
  }

  return { questId, replayedCount };
}

function buildUsername() {
  return `user_${Date.now().toString(36)}_${Math.random().toString(16).slice(2, 8)}`;
}

async function concurrentGuestUpgrade(page) {
  const username = buildUsername();
  const payload = { username, password: '123456', nickname: '并发转正' };

  const [a, b] = await page.evaluate(
    async ({ p, body }) => {
      async function send() {
        const response = await fetch(p, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await response.json();
        return { ok: response.ok, status: response.status, body: data };
      }

      return Promise.all([send(), send()]);
    },
    { p: '/api/auth/register', body: payload }
  );

  if (!a.ok || !a.body?.success) {
    throw new Error(`并发转正 A 失败: status=${a.status}, body=${JSON.stringify(a.body)}`);
  }
  if (!b.ok || !b.body?.success) {
    throw new Error(`并发转正 B 失败: status=${b.status}, body=${JSON.stringify(b.body)}`);
  }

  const replayedCount = [a.body.replayed, b.body.replayed].filter(Boolean).length;
  if (replayedCount < 1) {
    throw new Error(`并发转正未出现重放: a=${a.body.replayed}, b=${b.body.replayed}`);
  }

  const me = await apiJson(page, '/api/auth/me');
  if (!me.ok || !me.body?.user) {
    throw new Error(`读取当前用户失败: status=${me.status}`);
  }
  if (me.body.user.username !== username) {
    throw new Error(`转正用户名不一致: expected=${username}, actual=${me.body.user.username}`);
  }
  if (me.body.user.isGuest) {
    throw new Error(`转正后 isGuest 未关闭: body=${JSON.stringify(me.body)}`);
  }

  return { username, replayedCount };
}

async function concurrentCancelPendingOrder(page) {
  const user0 = await apiJson(page, '/api/user');
  if (!user0.ok || !user0.body?.data) {
    throw new Error(`读取用户失败: status=${user0.status}`);
  }
  const money0 = user0.body.data.resources?.virtualMoney;

  const priceResp = await apiJson(page, '/api/trading/price/RB0');
  if (!priceResp.ok || !priceResp.body?.data?.price) {
    throw new Error(`获取价格失败: status=${priceResp.status}, body=${JSON.stringify(priceResp.body)}`);
  }
  const triggerPrice = priceResp.body.data.price;

  const place = await apiJson(page, '/api/trading/order', {
    method: 'POST',
    body: JSON.stringify({
      code: 'RB0',
      direction: 'LONG',
      action: 'OPEN',
      type: 'LIMIT',
      price: triggerPrice,
      quantity: 1,
      leverage: 10
    })
  });
  if (!place.ok || !place.body?.success) {
    throw new Error(`创建挂单失败: status=${place.status}, body=${JSON.stringify(place.body)}`);
  }

  const orderId = place.body?.data?.order?.id;
  if (!orderId) {
    throw new Error(`创建挂单未返回订单: body=${JSON.stringify(place.body)}`);
  }

  const afterPlace = await apiJson(page, '/api/user');
  if (!afterPlace.ok || !afterPlace.body?.data) {
    throw new Error(`读取用户失败: status=${afterPlace.status}`);
  }
  const money1 = afterPlace.body.data.resources?.virtualMoney;

  if (!Number.isFinite(money0) || !Number.isFinite(money1) || money1 >= money0) {
    throw new Error(`挂单未冻结保证金: before=${money0}, after=${money1}`);
  }

  const [a, b] = await page.evaluate(
    async ({ p }) => {
      async function send() {
        const response = await fetch(p, {
          method: 'DELETE',
          credentials: 'include'
        });
        const data = await response.json();
        return { ok: response.ok, status: response.status, body: data };
      }
      return Promise.all([send(), send()]);
    },
    { p: `/api/trading/orders/${orderId}` }
  );

  if (!a.ok || !a.body?.success) throw new Error(`并发撤单 A 失败: status=${a.status}, body=${JSON.stringify(a.body)}`);
  if (!b.ok || !b.body?.success) throw new Error(`并发撤单 B 失败: status=${b.status}, body=${JSON.stringify(b.body)}`);

  const afterCancel = await apiJson(page, '/api/user');
  if (!afterCancel.ok || !afterCancel.body?.data) {
    throw new Error(`读取用户失败: status=${afterCancel.status}`);
  }
  const money2 = afterCancel.body.data.resources?.virtualMoney;

  if (!nearlyEqual(money2, money0, 1e-4)) {
    throw new Error(`并发撤单导致资金异常: before=${money0}, frozen=${money1}, after=${money2}`);
  }

  return { orderId, money0, money1, money2 };
}

async function concurrentTradingIdempotency(page) {
  const before = await apiJson(page, '/api/user');
  if (!before.ok || !before.body?.data) {
    throw new Error(`读取用户失败: status=${before.status}`);
  }
  const money0 = before.body.data.resources?.virtualMoney;

  const key = `concurrency-trading-${Date.now().toString(36)}`;
  const payload = {
    code: 'RB0',
    direction: 'LONG',
    action: 'OPEN',
    type: 'MARKET',
    quantity: 1,
    leverage: 10
  };

  const [a, b] = await page.evaluate(
    async ({ p, reqKey, body }) => {
      async function send() {
        const response = await fetch(p, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'x-idempotency-key': reqKey
          },
          body: JSON.stringify(body)
        });
        const data = await response.json();
        return { ok: response.ok, status: response.status, body: data };
      }

      return Promise.all([send(), send()]);
    },
    { p: '/api/trading/order', reqKey: key, body: payload }
  );

  if (!a.ok || !a.body?.success) throw new Error(`并发下单 A 失败: status=${a.status}, body=${JSON.stringify(a.body)}`);
  if (!b.ok || !b.body?.success) throw new Error(`并发下单 B 失败: status=${b.status}, body=${JSON.stringify(b.body)}`);

  const orderA = a.body?.data?.order?.id;
  const orderB = b.body?.data?.order?.id;
  if (!orderA || !orderB || orderA !== orderB) {
    throw new Error(`并发幂等未命中: orderA=${orderA}, orderB=${orderB}`);
  }

  const replayedCount = [a.body.replayed, b.body.replayed].filter(Boolean).length;
  if (replayedCount < 1) {
    throw new Error(`并发下单未出现重放: a=${a.body.replayed}, b=${b.body.replayed}`);
  }

  const after = await apiJson(page, '/api/user');
  if (!after.ok || !after.body?.data) {
    throw new Error(`读取用户失败: status=${after.status}`);
  }
  const money1 = after.body.data.resources?.virtualMoney;

  const replay = await apiJson(page, '/api/trading/order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-idempotency-key': key
    },
    body: JSON.stringify(payload)
  });
  if (!replay.ok || !replay.body?.success || !replay.body?.replayed) {
    throw new Error(`重放下单失败: status=${replay.status}, body=${JSON.stringify(replay.body)}`);
  }
  const orderReplay = replay.body?.data?.order?.id;
  if (orderReplay !== orderA) {
    throw new Error(`重放订单不一致: expected=${orderA}, actual=${orderReplay}`);
  }

  const afterReplay = await apiJson(page, '/api/user');
  if (!afterReplay.ok || !afterReplay.body?.data) {
    throw new Error(`读取用户失败: status=${afterReplay.status}`);
  }
  const money2 = afterReplay.body.data.resources?.virtualMoney;
  if (money1 !== money2) {
    throw new Error(`重放导致资金变化: after=${money1}, replay=${money2}, before=${money0}`);
  }

  return { orderId: orderA, money0, money1, money2 };
}

module.exports = {
  BASE_URL,
  apiJson,
  initGuestSession,
  concurrentTradingIdempotency,
  concurrentQuestSubmit,
  concurrentGuestUpgrade,
  concurrentCancelPendingOrder
};
