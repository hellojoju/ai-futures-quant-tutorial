---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 2 最小 Run UI + 短 Run 可玩闭环 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 2 最小 Run UI + 短 Run 可玩闭环 (PDCA)

## P - Plan

### 1) 背景
Phase 0/1 已完成后端闭环：Run/合同/构筑落库、合同池发牌、三选一发牌与选牌校验、评分字段规范化，并通过 E2E 与 `ci:quick` 回归。

Phase 2 的目标是把这些能力做成“玩家可直接玩的最小闭环”，且按你的选择：
- **优先做最小 Run UI**
- **选牌频率：每关必出**
- **Run 结构：短 Run（10-15 分钟，3-5 个合同）**

### 2) 本轮目标
1. 新增一个最小 Run 入口与 UI 流程：开始 Run → 获取下一合同 → 完成/结算 → 三选一选牌 → 下一关 → Run 结束结算。
2. 固定短 Run 节奏：默认 3-5 个合同（建议先做 3 关固定 + 1 关随机 = 4 关）。
3. 每关必出选牌：合同结算后必出现三选一面板（并使用后端 `dealId` 约束，避免刷新刷牌）。
4. 保持不耦合现有 quest 主线：Run 玩法作为并行模式入口，不影响 quests 主链路与晋升链路。

### 3) 非目标
1. 不做完整美术/动效重制（保持现有 UI 风格，先可玩）。
2. 不做“真实交易表现影响合同评分”的深集成（Phase 2 先允许用模拟提交/按钮完成合同，Phase 3 再接入交易行为采样）。
3. 不做卡牌/合同模板全量扩容（Phase 2 只需能支撑短 Run 的少量模板；Phase 3 再扩充到可刷规模）。

### 4) 方案概述

#### 4.1 UI 入口
- 入口位置（最小改动）：首页（Home）增加一个按钮/卡片 “🎮 Run 挑战”（不替换当前任务卡）。
- 进入后打开一个全屏 overlay（或新页面 `/run.html`）。
  - 推荐先用 overlay（和 TradingTerminal/QuizPanel 类似），减少路由与页面资源加载风险。

#### 4.2 UI 状态机（短 Run）
- 状态：`idle` → `running(contract)` → `settlement` → `choice` → `running(next)` → ... → `run_finish`
- 每关固定步骤：
  1) `GET /api/run/:runId/next-contract`
  2) `POST /api/run/:runId/contract/:templateId/start`
  3) “完成合同”交互（Phase 2 简化为：点击按钮选择通过/失败 + 录入简化指标；或者直接“通过”用于体验闭环）
  4) `POST /api/run/:runId/contract/:attemptId/finish`（写入 scoreBreakdown）
  5) `POST /api/run/:runId/next-choice`（attemptId）
  6) `POST /api/run/:runId/choice`（dealId + cardId）

#### 4.3 短 Run 关卡数控制
新增 Run 侧的轻量控制（不改 DB）：
- 在 `run.metadata` 里写入 `runPlan.totalContracts`（默认 4）
- 每完成一关 attempt 结算后更新 `runPlan.completedContracts`
- 当完成数到达上限，自动 `POST /api/run/:runId/finish`

#### 4.4 最小 UI 展示字段（必须可解释）
每关结算展示：
- 合同名称、是否通过、评级、总分
- scoreBreakdown 四分项（objective/risk/execution/buildFit）
- explain 字段（maxDrawdown、trades、hadStopLoss、liquidated、notes）
选牌展示：
- 三张候选卡：name/type/rarity/level（卡牌描述可先用 JSON 的 description）

### 5) 实施步骤（按顺序）
1. 新增前端组件：`run-panel.js`（overlay 模式）
2. 首页加入入口按钮（Home view 增加“Run 挑战”入口）
3. 实现 RunPanel 状态机：
   - start run（调用 `/api/run/start`）
   - per-contract loop（next-contract → start → finish → next-choice → choice）
   - run finish（达到关卡数上限 → `/api/run/:runId/finish`）
4. 让 UI 展示合同与卡牌定义：
   - 通过 `server/utils/run-content.js` 在后端读取 JSON
   - 前端通过新接口（或直接复用现有接口返回的 template/cardId 再调用一个“definition”接口）
   - Phase 2 优先最少接口：复用 `/next-contract` 返回 template，复用 `/next-choice` 返回 cardId/cardType/rarity/level；卡牌 name/description 可通过新增 `GET /api/run/content/cards`（或在 next-choice 直接带上展示字段）
5. 新增 E2E（Playwright 或 API 脚本）验证 UI 能打开并完成一轮短 Run（最小 smoke）
6. 回归：跑 `npm run ci:quick`
7. 文档回填 D/C/A，更新交接看板与 changelog

### 6) 风险与回滚
- 风险：前端 overlay 引入状态机后容易出现重复请求/刷新刷牌。
  - 缓解：强制使用 `dealId`，并利用后端 `metadata.nextContract/nextChoice` 去重。
- 风险：Run UI 与 quest UI 并行导致玩家迷路。
  - 缓解：明确入口文案：Run 为“挑战模式”，主线任务仍在任务看板。
- 回滚：本轮前端新增为独立组件，可直接移除入口按钮即可回退到主线模式；后端接口保持兼容。

### 7) 验证方案与验收标准（DoD）
验收清单：
- `docs/reports/2026-04-18-run-contract-build-b2b3-phase2-validation-checklist.md`

本轮完成定义：
1. 玩家可通过首页入口开启一局短 Run（3-5 关），每关结算后出现三选一选牌。
2. 完成到上限后自动结算 Run 并展示结果。
3. `npm run ci:quick` 通过。

---

## D - Do
- 已完成：
  1. 前端 Run 面板（overlay）：
     - 新增 [run-panel.js](../../public/js/components/run-panel.js)
     - 支持短 Run（默认 4 关），每关流程：next-contract → start → finish → next-choice → choice → next
     - 结算输入采用最小字段（maxDrawdown/trades/stopLoss/liquidated），并写入 `scoreBreakdown.explain`
  2. UI 入口：
     - 实际实现为“顶部按钮入口”（更符合当前场景化主链路）：[ui.js](../../public/js/ui.js) 新增 `Run挑战` 按钮 `#run-btn`
     - 同时在 Home view 增加了 Run 卡片入口（但当前版本主链路以场景为主，Home view 不作为主入口）
  3. 静态资源加载：
     - [game.html](../../public/game.html) 引入 `js/components/run-panel.js`
  4. 后端内容接口：
     - [run.js](../../server/routes/run.js) 新增：
       - `GET /api/run/content/cards`
       - `GET /api/run/content/contracts`
  5. UI Smoke 测试：
     - 新增 [test-run-ui-smoke.js](../../test/test-run-ui-smoke.js)
     - `package.json` 新增脚本 `test:run-ui-smoke`

---

## C - Check
- 语法校验：
  - `node --check server/routes/run.js` => PASS
  - `node --check public/js/components/run-panel.js` => PASS
- UI Smoke：
  - 启动服务后 `npm run test:run-ui-smoke` => PASS
- 回归门禁：
  - `npm run ci:quick` => PASS

---

## A - Act
- 有效做法（纳入标准）：
  1. Run UI 以 overlay 形式接入，避免新增页面路由与资源加载复杂度，且与现有 TradingTerminal/QuizPanel 风格一致。
  2. 入口放在 Header 更符合当前“场景化主链路”，不会受 Home view 是否渲染影响。
- 风险与改进：
  1. 当前 Phase 2 结算为“最小手动输入”，尚未接入真实交易行为采样；Phase 3 需要把交易动作/风险事件写入 runtimeSummary 与 explain 字段。
  2. 卡牌与合同数量偏少，只保证短 Run 闭环可玩；Phase 3 需要扩充到可刷规模并加入重复保护/稀有度配额。
  3. 目前短 Run 关卡数控制在前端状态，后续建议把 runPlan.completedContracts 同步写入 `run.metadata`，便于恢复/审计。
