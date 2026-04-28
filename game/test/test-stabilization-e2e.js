const { chromium } = require('playwright');

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3001';
const QUEST_IDS = ['quest_1', 'quest_2', 'quest_3', 'quest_4', 'quest_5', 'quest_6'];

function isBenignConsoleError(text) {
  const value = String(text || '');
  const benignMarkers = [
    'ERR_CONNECTION_CLOSED',
    'ERR_ABORTED',
    'favicon.ico',
    'the server responded with a status of 404',
    'Failed to load resource'
  ];
  return benignMarkers.some((marker) => value.includes(marker));
}

function buildSubmitPayload(questId) {
  return {
    answers: [
      {
        question: `stabilization-check-${questId}`,
        answer: '这是一次稳定性验证提交，用于验证任务主链路可持续运行。'
      }
    ],
    score: 85,
    grade: 'A',
    evaluation: {
      source: 'stabilization-e2e',
      canPromote: true
    },
    data: {
      questId,
      questType: 'stabilization'
    }
  };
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
  await page.addInitScript(() => {
    try {
      window.__E2E__ = true;
      window.localStorage.setItem('quant_onboarding_v1_done', '1');
      window.localStorage.setItem('quant_e2e_skip_onboarding', '1');
    } catch (_e) {}
  });

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!isBenignConsoleError(text)) {
        consoleErrors.push(text);
      }
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  try {
    console.log('[Stabilization E2E] 打开游戏页面');
    await page.goto(`${BASE_URL}/game.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);

    const guest = await apiJson(page, '/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({})
    });
    if (!guest.ok || !guest.body?.success) {
      throw new Error(`游客会话初始化失败: status=${guest.status}`);
    }

    const init = await apiJson(page, '/api/user');
    if (!init.ok || !init.body?.data) {
      throw new Error(`初始化用户失败: status=${init.status}`);
    }
    console.log(`[Stabilization E2E] 当前用户: ${init.body.data.id}`);

    const questResults = [];
    for (const questId of QUEST_IDS) {
      const start = await apiJson(page, `/api/quest/${questId}/start`, { method: 'POST' });
      if (!start.ok || !start.body?.success) {
        throw new Error(`${questId} start 失败: status=${start.status}, body=${JSON.stringify(start.body)}`);
      }

      const payload = buildSubmitPayload(questId);
      const submitOptions = {
        method: 'POST',
        body: JSON.stringify(payload)
      };

      if (questId === 'quest_1') {
        const replayKey = `stabilization-replay-${Date.now()}`;
        submitOptions.headers = {
          'Content-Type': 'application/json',
          'x-idempotency-key': replayKey
        };
      }

      const submit = await apiJson(page, `/api/quest/${questId}/submit`, submitOptions);
      if (!submit.ok || !submit.body?.success) {
        throw new Error(`${questId} submit 失败: status=${submit.status}, body=${JSON.stringify(submit.body)}`);
      }

      if (questId === 'quest_1') {
        const firstUser = await apiJson(page, '/api/user');
        if (!firstUser.ok || !firstUser.body?.data) {
          throw new Error(`quest_1 首次提交后读取用户失败: status=${firstUser.status}`);
        }

        const replayKey = submitOptions.headers['x-idempotency-key'];
        const replay = await apiJson(page, `/api/quest/${questId}/submit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-idempotency-key': replayKey
          },
          body: JSON.stringify(payload)
        });
        if (!replay.ok || !replay.body?.success) {
          throw new Error(`quest_1 幂等重放失败: status=${replay.status}, body=${JSON.stringify(replay.body)}`);
        }
        if (!replay.body?.replayed) {
          throw new Error(`quest_1 幂等重放未命中: body=${JSON.stringify(replay.body)}`);
        }

        const secondUser = await apiJson(page, '/api/user');
        if (!secondUser.ok || !secondUser.body?.data) {
          throw new Error(`quest_1 重放后读取用户失败: status=${secondUser.status}`);
        }

        const firstMoney = firstUser.body.data.resources?.virtualMoney;
        const secondMoney = secondUser.body.data.resources?.virtualMoney;
        const firstExp = firstUser.body.data.user?.experience;
        const secondExp = secondUser.body.data.user?.experience;
        if (firstMoney !== secondMoney || firstExp !== secondExp) {
          throw new Error(
            `quest_1 重放导致奖励重复发放: before={money:${firstMoney},exp:${firstExp}}, after={money:${secondMoney},exp:${secondExp}}`
          );
        }
      }

      questResults.push({
        questId,
        passed: submit.body?.data?.passed,
        grade: submit.body?.data?.grade
      });
      console.log(`[Stabilization E2E] ${questId} 完成: grade=${submit.body?.data?.grade}`);
    }

    const finalUser = await apiJson(page, '/api/user');
    if (!finalUser.ok || !finalUser.body?.data) {
      throw new Error(`读取最终用户状态失败: status=${finalUser.status}`);
    }

    const finalQuestList = await apiJson(page, '/api/quest');
    if (!finalQuestList.ok || !finalQuestList.body?.data) {
      throw new Error(`读取任务列表失败: status=${finalQuestList.status}`);
    }

    const userData = finalUser.body.data;
    const completed = new Set(userData.tasks?.completed || []);
    const position = userData.user?.position;

    const allCompleted = QUEST_IDS.every((id) => completed.has(id));
    if (!allCompleted) {
      throw new Error(`任务完成集缺失: completed=${JSON.stringify([...completed])}`);
    }

    if (position !== 'trader') {
      throw new Error(`职位晋升异常: expected=trader, actual=${position}`);
    }

    const traderQuests = finalQuestList.body.data?.trader || [];
    const quest7 = traderQuests.find((q) => q.id === 'quest_7');
    const quest7Unlocked = Boolean(quest7 && quest7.status !== 'locked');
    if (!quest7Unlocked) {
      throw new Error(`quest_7 未解锁: ${JSON.stringify(quest7)}`);
    }

    const sceneProbe = await page.evaluate(() => {
      const hasSceneManager = Boolean(window.SceneManager);
      const hasPhone = Boolean(window.PhoneDialog);
      let currentScene = null;
      let phoneVisible = false;
      if (window.SceneManager) {
        window.SceneManager.switchTo('mentor-office');
        currentScene = window.SceneManager.currentScene?.name || null;
      }
      if (window.PhoneDialog) {
        window.PhoneDialog.show();
        phoneVisible = Boolean(document.querySelector('.phone-dialog-overlay'));
        window.PhoneDialog.hide();
      }
      return { hasSceneManager, hasPhone, currentScene, phoneVisible };
    });

    if (!sceneProbe.hasSceneManager || !sceneProbe.hasPhone) {
      throw new Error(`入口组件缺失: ${JSON.stringify(sceneProbe)}`);
    }
    if (sceneProbe.currentScene !== 'mentor-office') {
      throw new Error(`mentor-office 入口异常: ${JSON.stringify(sceneProbe)}`);
    }
    if (!sceneProbe.phoneVisible) {
      throw new Error(`phone dialog 未显示: ${JSON.stringify(sceneProbe)}`);
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `页面错误: console=${JSON.stringify(consoleErrors.slice(0, 3))}, page=${JSON.stringify(pageErrors.slice(0, 3))}`
      );
    }

    console.log('[Stabilization E2E] PASS');
    console.log(
      JSON.stringify(
        {
          questResults,
          finalPosition: position,
          completedCount: completed.size,
          quest7Status: quest7?.status || null,
          sceneProbe
        },
        null,
        2
      )
    );
  } catch (error) {
    console.error('[Stabilization E2E] FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
