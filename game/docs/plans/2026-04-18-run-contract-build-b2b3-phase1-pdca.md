---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 1 合同池/选牌/评分字段后端闭环 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 1 合同池/选牌/评分字段后端闭环 (PDCA)

## P - Plan

### 1) 背景
Phase 0 已完成 Run/合同/构筑的最小落库与 API 脚手架（Run、ContractAttempt、RunCard），并验证迁移链与并发门禁不退化。下一步需要把“可重复刷”的关键三件事做成后端闭环：
1) 合同池（可按段位/权重抽取）
2) 三选一选牌（按稀有度/标签/重复保护）
3) 固定且可解释的评分字段（为后续 UI 与复盘服务）

### 2) 本轮目标
1. 提供 `contract pool`：按 Run 难度/段位返回下一关合同候选（不依赖前端写死）。
2. 提供 `choice generator`：基于当前构筑与合同标签，生成三选一（Core/Module/Tactic）候选，并记录发牌与选择。
3. 评分字段固定化：约定 `scoreBreakdown` 的 schema（objective/risk/execution/buildFit/total + 若干必选解释字段），并在 ContractAttempt.finish 时做结构校验与归一化。
4. 增加最小门禁：新增 1 条 E2E 脚本覆盖 “start run -> next contract -> finish attempt -> next choice -> pick -> finish run”。

### 3) 非目标
1. 不做 UI，不改前端主流程。
2. 不做真实“行情驱动的合同生成”（先做模板抽取与权重）。
3. 不做卡牌与合同模板全量入库（继续以 JSON 为源，必要时追加 seed 骨架）。

### 4) 方案与接口（草案）

#### 4.1 内容源
- `data/contracts.json`：增加字段：`weight`、`requiresTags`、`forbiddenTags`、`nextTiers`
- `data/cards.json`：增加字段：`weightByTier`、`uniquePerRun`、`requiresTags`、`exclusiveGroup`

#### 4.2 API（新增）
- `GET /api/run/:runId/next-contract`：返回一个合同模板（或候选列表），并写入 Run 的 `metadata.nextContract` 轨迹（用于审计/复盘）。
- `POST /api/run/:runId/next-choice`：返回三选一候选（并写入“发牌记录”，避免刷新刷牌）。

#### 4.3 评分字段规范化
ContractAttempt.finish 输入允许自由，但落库时统一成：
```json
{
  "objective": 0,
  "risk": 0,
  "execution": 0,
  "buildFit": 0,
  "total": 0,
  "explain": {
    "maxDrawdown": 0,
    "trades": 0,
    "hadStopLoss": true,
    "liquidated": false,
    "notes": []
  }
}
```

### 5) 验证与验收
- 新增验证清单文档（Phase 1）
- 必须通过：
  - `npm run ci:quick`
  - 新增 Phase 1 E2E 脚本

---

## D - Do
- 已完成：
  1. 内容源读取：将 `server/utils/run-content.js` 改为运行时读取 JSON（避免 `require` 缓存导致的热更新/调试困扰）。
  2. 合同池（后端闭环）：
     - 新增 `GET /api/run/:runId/next-contract`（基于 `data/contracts.json` + 权重抽取；写入 run.metadata.nextContract 作为“发牌记录”）。
     - 合同开始时消费发牌记录：`POST /api/run/:runId/contract/:templateId/start` 会将 `nextContract` 写入 `contractHistory` 并清空。
  3. 三选一选牌（后端闭环）：
     - 新增 `POST /api/run/:runId/next-choice`：基于合同推荐标签与当前构筑，生成三选一候选并写入 run.metadata.nextChoice（刷新不刷牌）。
     - 选牌消费校验：`POST /api/run/:runId/choice` 增加 `dealId` 校验与“必须从候选中选择”的约束，并写入 `choiceHistory`。
  4. 评分字段固定化：
     - 新增评分与构筑引擎：[run-engine.js](../../server/services/run-engine.js)
     - `ContractAttempt.finish` 统一写入规范化 `scoreBreakdown`（objective/risk/execution/buildFit/total + explain 子结构）。
  5. 内容权重补齐：
     - `data/contracts.json` 增加 `weight`
     - `data/cards.json` 增加 `weightByTier`
  6. 测试门禁：
     - 新增 Phase 1 E2E：`test/test-run-contract-flow-e2e.js`
     - `package.json` 新增 `test:run-contract-flow`
  7. 稳定性修复：
     - 并发门禁 flaky 修复：将 `initGuestSession` 的 `page.goto(..., waitUntil: 'networkidle')` 改为 `domcontentloaded`，避免外部资源/心跳导致的超时。

---

## C - Check
- 语法校验：
  - `node --check server/services/run-engine.js` => PASS
  - `node --check server/routes/run.js` => PASS
  - `node --check test/test-run-contract-flow-e2e.js` => PASS
- 功能验证：
  - `npm run test:run-contract` => PASS
  - `npm run test:run-contract-flow` => PASS
- 回归门禁：
  - `npm run ci:quick` => PASS（包含并发门禁）

---

## A - Act
- 有效做法（纳入标准）：
  1. “发牌记录写入 run.metadata”可避免刷新刷牌，且不引入额外表结构，适合 Phase 1 快速闭环。
  2. Playwright E2E 不依赖 `networkidle` 作为页面加载门禁，优先使用 `domcontentloaded` + API 级校验，显著降低外网资源波动带来的 flaky。
- 风险与改进：
  1. 当前卡牌/合同模板数量很少，Phase 2 需要扩充 JSON 内容并引入“重复保护/稀有度配额”等机制，否则三选一可重复性偏高。
  2. `metadata` 内的历史数组会随 Run 变长，后续需限制长度或转入独立表（Phase 3 决策）。
- 下一轮建议（Phase 2）：
  1. 补齐“合同序列与难度递增策略”（例如 rookie 先固定 2 个合同再进入随机池）。
  2. 补齐“构筑约束”（Core 只能 1 个、Module 上限、Tactic 消耗等）与更真实的卡牌效果挂钩点。
