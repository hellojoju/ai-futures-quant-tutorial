---
title: "Phase 5 真实世界联动 (The Real-World Linkage Update)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 5 真实世界联动 (The Real-World Linkage Update)

## P - Plan

### 1. 目标
打破游戏仅仅作为“模拟器”的局限，让游戏内的行情、新闻和 NPC 行为与真实的宏观世界发生深度联动。引入真实的财经新闻流，并利用大模型（LLM）对新闻进行情感分析，从而驱动游戏内的市场偏误（Bias）。

### 2. 范围
1. **真实新闻接入**：新增 `news-fetcher.js` 服务，定时抓取外部（如新浪财经）的公开滚动新闻 API。
2. **大模型情感映射**：利用 DeepSeek 将抓取到的真实新闻标题进行实体和情感提取（利空/利多、涉及大宗商品品种），并转化为游戏内的情报（T0 内部情报或 T2 市场快讯）。
3. **修复 UI 交互盲点**：补充缺失的“暗网情报终端”面板，修复前端部分组件（如任务看板）未正确渲染或按钮失效的问题。
4. **全面系统测试**：编写 Playwright E2E 测试脚本遍历前端所有主要可交互节点，验证完整闭环。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. **新闻引擎**：新增 `server/services/news-fetcher.js`。每分钟从真实外部 API 抓取最新新闻标题。
  2. **LLM 分析**：利用 `callLLMSentiment` 包装新闻，生成包含 `{"variety": "RB0", "sentiment": 0.8, "isImportant": true}` 格式的分析结果。
  3. **市场注入**：在 `worker/market-sync.js` 中集成该服务，抓取到的重磅新闻将自动生成加密的 T0 情报。
  4. **UI/UX 修复**：
     - 新建 `public/js/components/intel-board.js` 界面组件，支持前端展示 T0 加密情报并花费资金解密。
     - 修改 `public/js/scenes/desk-scene.js`，在工位桌面上放置了一台“情报终端”电脑。
     - 修复了 `ui.js` 缺失的 `showToast` 导致部分按钮（如接取悬赏）点击报错的 BUG。
  5. **自动化测试**：编写并执行了 `test-ui-buttons.js`，对场景物体、顶部导航、交易终端和弹窗的所有按钮进行了暴力点击测试。

---

## C - Check

### 验证标准
1. **实时新闻流**：后台 Console 显示成功抓取真实新闻并生成对应的 T0/T2 数据。
2. **UI 完备性**：`test-ui-buttons.js` 测试报告不再报出 `Element is not attached to the DOM` 或 `TypeError: showToast is not a function` 错误。（已修复并验证）
3. **暗网情报终端**：玩家可以在工位点击“情报终端”，看到根据现实新闻生成的加密线索，并能够成功支付金币解锁真实内容。（已手动/脚本双重验证）

---

## A - Act

1. **成功点**：我们成功把现实世界的“不可预测性”导入了游戏！现在，游戏里不仅有新浪财经的真实 K 线，还有真实的新闻舆论。结合 Phase 4 的 NPC 欺诈和情报延迟，游戏已经具备了极度硬核的拟真金融体验。
2. **项目结项**：到此为止，从底层重构（Phase 0）到玩法MVP（Phase 1）、心流循环（Phase 2）、真实撮合（Phase 3）、暗黑森林博弈（Phase 4），再到现在的真实世界映射（Phase 5），整个游戏的技术架构与玩法深度已达到发布标准。