const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:3001';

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

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await page.goto(`${BASE_URL}/game.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);

    const guest = await apiJson(page, '/api/auth/guest', { method: 'POST', body: JSON.stringify({}) });
    if (!guest.ok || !guest.body?.success) {
      throw new Error(`游客会话初始化失败: status=${guest.status}`);
    }

    const init = await apiJson(page, '/api/user');
    if (!init.ok || !init.body?.data) {
      throw new Error(`初始化用户失败: status=${init.status}`);
    }

    await waitForPrice(page, 'RB0');

    const before = await apiJson(page, '/api/user');
    if (!before.ok || !before.body?.data) {
      throw new Error(`读取用户失败: status=${before.status}`);
    }
    const money0 = before.body.data.resources?.virtualMoney;

    const key = `trading-idem-${Date.now().toString(36)}`;
    const payload = {
      code: 'RB0',
      direction: 'LONG',
      action: 'OPEN',
      type: 'MARKET',
      quantity: 1,
      leverage: 10
    };

    const first = await apiJson(page, '/api/trading/order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-idempotency-key': key
      },
      body: JSON.stringify(payload)
    });
    if (!first.ok || !first.body?.success) {
      throw new Error(`首次下单失败: status=${first.status}, body=${JSON.stringify(first.body)}`);
    }
    if (first.body.replayed) {
      throw new Error(`首次下单错误命中重放: body=${JSON.stringify(first.body)}`);
    }
    const firstOrderId = first.body?.data?.order?.id;
    if (!firstOrderId) {
      throw new Error(`首次下单未返回订单: body=${JSON.stringify(first.body)}`);
    }

    const afterFirst = await apiJson(page, '/api/user');
    if (!afterFirst.ok || !afterFirst.body?.data) {
      throw new Error(`首次下单后读取用户失败: status=${afterFirst.status}`);
    }
    const money1 = afterFirst.body.data.resources?.virtualMoney;

    const second = await apiJson(page, '/api/trading/order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-idempotency-key': key
      },
      body: JSON.stringify(payload)
    });
    if (!second.ok || !second.body?.success) {
      throw new Error(`重放下单失败: status=${second.status}, body=${JSON.stringify(second.body)}`);
    }
    if (!second.body.replayed) {
      throw new Error(`重放未命中: body=${JSON.stringify(second.body)}`);
    }

    const secondOrderId = second.body?.data?.order?.id;
    if (secondOrderId !== firstOrderId) {
      throw new Error(`重放订单不一致: first=${firstOrderId}, second=${secondOrderId}`);
    }

    const afterSecond = await apiJson(page, '/api/user');
    if (!afterSecond.ok || !afterSecond.body?.data) {
      throw new Error(`重放后读取用户失败: status=${afterSecond.status}`);
    }
    const money2 = afterSecond.body.data.resources?.virtualMoney;

    if (money1 !== money2) {
      throw new Error(`重放导致资金变化: afterFirst=${money1}, afterSecond=${money2}, before=${money0}`);
    }

    console.log('[Trading Idempotency E2E] PASS');
    console.log(JSON.stringify({ firstOrderId, money0, money1, money2 }, null, 2));
  } catch (error) {
    console.error('[Trading Idempotency E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();

