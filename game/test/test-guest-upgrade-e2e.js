const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:3001';

function buildUsername() {
  return `user_${Date.now().toString(36)}_${Math.random().toString(16).slice(2, 8)}`;
}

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

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await page.goto(`${BASE_URL}/game.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    const guest = await apiJson(page, '/api/auth/guest', { method: 'POST', body: JSON.stringify({}) });
    if (!guest.ok || !guest.body?.success) {
      throw new Error(`游客会话初始化失败: status=${guest.status}`);
    }

    const init = await apiJson(page, '/api/user');
    if (!init.ok || !init.body?.data) {
      throw new Error(`初始化用户失败: status=${init.status}`);
    }

    const guestId = init.body.data.id;
    const targetExp = 42;

    const patch = await apiJson(page, '/api/user/path', {
      method: 'PATCH',
      body: JSON.stringify({ path: 'user.experience', value: targetExp })
    });
    if (!patch.ok || !patch.body?.success) {
      throw new Error(`写入经验失败: status=${patch.status}, body=${JSON.stringify(patch.body)}`);
    }

    const beforeUpgrade = await apiJson(page, '/api/user');
    if (!beforeUpgrade.ok || beforeUpgrade.body?.data?.user?.experience !== targetExp) {
      throw new Error(`升级前经验未落库: status=${beforeUpgrade.status}, body=${JSON.stringify(beforeUpgrade.body)}`);
    }

    const username = buildUsername();
    const register = await apiJson(page, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password: '123456', nickname: '转正用户' })
    });
    if (!register.ok || !register.body?.success) {
      throw new Error(`游客转正失败: status=${register.status}, body=${JSON.stringify(register.body)}`);
    }
    if (!register.body?.upgradedFromGuest) {
      throw new Error(`未命中转正分支: body=${JSON.stringify(register.body)}`);
    }

    const me = await apiJson(page, '/api/auth/me');
    if (!me.ok || !me.body?.user) {
      throw new Error(`读取当前用户失败: status=${me.status}`);
    }
    if (me.body.user.username !== username) {
      throw new Error(`用户名未更新: expected=${username}, actual=${me.body.user.username}`);
    }
    if (me.body.user.isGuest) {
      throw new Error(`转正后 isGuest 未关闭: body=${JSON.stringify(me.body)}`);
    }

    const afterUpgrade = await apiJson(page, '/api/user');
    if (!afterUpgrade.ok || !afterUpgrade.body?.data) {
      throw new Error(`转正后读取用户失败: status=${afterUpgrade.status}`);
    }

    const finalId = afterUpgrade.body.data.id;
    const finalExp = afterUpgrade.body.data.user?.experience;

    if (finalId !== guestId) {
      throw new Error(`转正导致 userId 变化: before=${guestId}, after=${finalId}`);
    }
    if (finalExp !== targetExp) {
      throw new Error(`转正导致进度丢失: expectedExp=${targetExp}, actualExp=${finalExp}`);
    }

    console.log('[Guest Upgrade E2E] PASS');
    console.log(JSON.stringify({ guestId, username, finalId, finalExp }, null, 2));
  } catch (error) {
    console.error('[Guest Upgrade E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();

