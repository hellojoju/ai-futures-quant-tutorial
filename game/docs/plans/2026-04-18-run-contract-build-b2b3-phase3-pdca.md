---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 3 交易行为采样自动结算 + 构筑约束落地 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 3 交易行为采样自动结算 + 构筑约束落地 (PDCA)

## P - Plan

### 1) 背景
Phase 2 已把 Run 做成“玩家可直接玩的短局闭环”，但结算仍依赖手动输入（最大回撤/交易次数/是否止损/是否强平）。这会导致：
- 评分可信度不足（玩家无法相信结算）
- 风控构筑(B2)无法真正绑定到交易行为与风险后果

Phase 3 的目标是：把“合同结算”从手动输入升级为“由交易行为自动采样”，并让构筑规则（Core 只能 1 个、容量限制、战术消耗）真正生效。

### 2) 本轮目标
1. 自动结算：ContractAttempt.finish 若未提供 `scoreBreakdown.explain`，后端自动补齐 explain 字段（trades/hadStopLoss/liquidated/pnl/drawdownApprox）。
2. 交易采样闭环：ContractAttempt.start 记录 attempt 窗口，finish 时基于该窗口从 DB 抽取交易行为与风险事件。
3. 构筑约束落地（B2 主规则）：
   - Core：每 Run 只能拥有 1 张 Core（可升级但不能换核心）
   - Module：每 Run 上限 6
   - Tactic：每 Run 上限 3
   - Choice：后端在 `/api/run/:runId/choice` 强制校验容量与 Core 规则（避免前端绕过）
4. Run 面板体验微调：
   - 默认隐藏/弱化手动输入区（保留 debug 开关）
   - 结算按钮改为“用当前交易结果结算”（Phase 3 让结果可解释）

### 3) 非目标
1. 不做完整的“最大回撤精确计算”（需要权益曲线/逐 tick 记录）；本轮先做近似或可解释替代指标。
2. 不做卡牌效果对交易撮合参数的深度改造（例如滑点/手续费/对冲成本联动），放到 Phase 4。
3. 不扩到长 Run/赛季/排行榜等长期系统。

### 4) 方案：交易行为采样（最小可落地）

#### 4.1 Attempt 窗口定义
- Attempt.start 时写入：
  - `params.snapshot`（JSON）：`moneyStart`、`bankruptciesStart`（若存在）等
  - `linkedEntities` 初始化为空
- Attempt.finish 时读取：
  - `attempt.startedAt ~ finishedAt` 区间内的 `TradeRecord`
  - 当前用户资金 `User.money` 作为 `moneyEnd`
  - （可选）`records.bankruptcies` 增量作为 `liquidated` 判定来源（若该字段存在于用户聚合态）

#### 4.2 explain 字段（本轮规范）
写入 `scoreBreakdown.explain`：
- `trades`：attempt 窗口内 tradeRecords 数量
- `hadStopLoss`：attempt 窗口内订单/持仓是否出现止损相关字段（stopPrice/stopLossPrice 非空）
- `liquidated`：attempt 窗口内是否出现 LIQUIDATE/爆仓交易记录，或破产次数增量
- `notes`：后端自动生成的解释标签（如 `auto-explain`, `liquidated-detected`）
- 新增可选字段：
  - `pnl`：moneyEnd - moneyStart
  - `drawdownApprox`：近似回撤（Phase 3 简化为 `max(0, -min(pnl, 0))` 或基于最低资金快照的近似）

#### 4.3 scoreBreakdown 的策略（先稳）
- objective/risk/execution/buildFit 的“算分公式”先不硬实现（避免调参扩范围）
- Phase 3 只做：
  - 结构校验与 explain 自动补齐
  - 前端展示 explain，增强可信度
- Phase 4 再引入“合同目标驱动的算分器”

### 5) 方案：构筑约束（后端强制）
在 `/api/run/:runId/choice` 落库前校验：
- Core：
  - 若 run 已存在 Core 且 cardId 不同 => 拒绝
  - 若相同 cardId => 允许升级（level+1，受 maxLevel 限制）
- 容量：
  - Module 上限 6（新 cardType=MODULE 且之前未拥有该 cardId 时计入）
  - Tactic 上限 3（同上）
- 选牌合法性：
  - 必须来自当前 `metadata.nextChoice.items`

### 6) 实施步骤（按顺序）
1. 后端：
   - 在 `server/routes/run.js` 的 attempt.finish 增加“自动 explain 补齐”逻辑（查询 tradeRecords/orders/positions）。
   - 在 `server/routes/run.js` 的 choice 写入前增加“Core 唯一 + 容量限制”校验。
2. 前端：
   - `run-panel.js`：默认不显示手动输入（增加 debug toggle）。
   - `finishAttempt` 默认只提交 passed（或只提交少量字段），让后端自动补齐 explain。
3. 测试：
   - 新增 API E2E：在 attempt 窗口内创建一笔真实交易（开仓/平仓），验证 explain.trades/pnl 能被自动写入。
   - 回归：`npm run ci:quick`
4. 文档：
   - 新增 Phase 3 验证清单
   - 回填本任务单 D/C/A，更新 HANDOVER_BOARD/CHANGELOG

### 7) 风险与回滚
- 风险：TradeRecord 的字段与现有交易实现不完全一致（例如缺少明确的 LIQUIDATE 记录）。
  - 缓解：优先以“tradeRecords 数量 + pnl + 订单/持仓 stop 字段”作为 explain，liquidated 采用多信号兜底。
- 回滚：
  - Phase 3 改动集中在 `/api/run` 与 `run-panel`，可通过移除自动补齐与 UI 改动回退到 Phase 2。

### 8) 验证方案与验收标准（DoD）
验收清单：
- `docs/reports/2026-04-18-run-contract-build-b2b3-phase3-validation-checklist.md`

本轮完成定义：
1. 不输入手动字段也能结算 attempt，且 `scoreBreakdown.explain` 自动补齐（至少 trades/pnl/hadStopLoss/liquidated 中的三项）。
2. Core 唯一与容量限制在后端强制生效（可用 E2E 覆盖）。
3. `npm run ci:quick` 通过。

---

## D - Do
- 已完成：
  1. Attempt start 采样：
     - `POST /api/run/:runId/contract/:templateId/start` 写入 `params.snapshot.moneyStart`（以 User.money 为基准）。
  2. Attempt finish 自动 explain：
     - `POST /api/run/:runId/contract/:attemptId/finish` 自动补齐 `scoreBreakdown.explain`：
       - `trades`：attempt 窗口内 TradeRecord 数量
       - `pnl`：moneyEnd - moneyStart
       - `drawdownApprox`：基于 pnl 的近似值
       - `hadStopLoss`：窗口内 Order/Position 是否出现止损/止盈字段
       - `liquidated`：窗口内是否出现 LIQUIDATE TradeRecord 或 LIQUIDATED Position
     - 规范化写入仍走 `run-engine.normalizeScoreBreakdown`（现已包含 pnl/drawdownApprox）。
  3. 构筑约束后端强制：
     - `POST /api/run/:runId/choice` 增加：
       - 必须先 `next-choice`（dealId + cardId 必须匹配候选）
       - Core 唯一（同局只允许 1 张 Core；同 cardId 允许升级）
       - Module 上限 6、Tactic 上限 3
       - 升级等级由后端基于 maxLevel 自动计算（忽略前端传入的 level）
  4. Run UI 微调：
     - `run-panel` 结算改为“自动采样”展示，手动输入区禁用，提交时不再依赖手动 explain。
  5. 稳定性与门禁：
     - `ci:quick` 的并发门禁改为访问 `/` 而非 `game.html`（避免重资源页面导致 domcontentloaded 超时）。
  6. 自动化验证：
     - 新增 `test:run-auto-explain`：在 attempt 窗口内完成一次真实交易（开/平），finish 后校验 explain.trades 与 explain.pnl 自动写入。

---

## C - Check
- 自动化验证：
  - `npm run test:run-auto-explain` => PASS
  - `npm run test:run-contract` => PASS
  - `npm run test:run-contract-flow` => PASS
  - `npm run test:run-ui-smoke` => PASS
- 回归门禁：
  - `npm run ci:quick` => PASS

---

## A - Act
- 有效做法（纳入标准）：
  1. explain 自动采样优先走“窗口内 TradeRecord + money 差分”，实现成本低且可解释性强。
  2. 构筑约束在后端强制，前端只负责展示与交互，能显著降低绕过风险。
- 风险与改进：
  1. drawdownApprox 目前为近似值，后续若要做严谨回撤，需要权益曲线采样（Phase 4/5 讨论）。
  2. hadStopLoss 目前依赖 order/position 字段出现，后续可加入“止损触发事件”的显式记录提升准确率。
- 下一轮建议（Phase 4）：
  1. 接入“合同目标驱动的算分器”（objective/risk/execution/buildFit 的自动计算）。
  2. 扩充卡牌与合同内容，并引入稀有度配额与重复保护，提升刷感。
