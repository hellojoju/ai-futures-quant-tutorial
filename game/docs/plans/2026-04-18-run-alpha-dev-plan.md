---
title: "Run Alpha：后续开发计划（从 Step 2 开始）"
date: "2026-04-18"
status: "Done"
owner: "SOLO"
---

# Run Alpha：后续开发计划（从 Step 2 开始）

## 0. 当前完成情况（对齐四份入口文档）

- 产品方向：以 Run 为主循环，主线为教学与解锁层（见 [2026-04-18-run-alpha-blueprint.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/design/2026-04-18-run-alpha-blueprint.md)）
- 工程底座：Run/合同/构筑入库 + 合同池 + 三选一 + 自动 explain/auto score（见 [HANDOVER_BOARD.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/process/HANDOVER_BOARD.md)）
- Run Alpha Step 1：合同限制已接入真实交易路由，并落库违规事件（见 [2026-04-18-run-alpha-pdca.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/plans/2026-04-18-run-alpha-pdca.md) 的 D/C）

## 1. 开发顺序（后续唯一主线）

### Step 2：卡牌效果首批接线（目标：玩法发生变化）

1. 交易侧（下单裁决/动作可用性）
   - `mod_position_limit`：限制加仓次数 / 限制同方向持仓累计手数（优先做“禁止加仓”与“总手数上限”两种）
   - `mod_trend_filter`：根据市场状态（或合约/场景信号）对方向进行软/硬限制（优先做“硬限制：只允许某方向开仓”）
2. 风控侧（事件触发/强制平仓）
   - `mod_volatility_guard`：波动过高时强制降低杠杆上限或强制触发减仓/禁开（优先做“降低 maxLeverage”）
3. 战术侧（主动按钮）
   - `tac_reduce_half`：一键减半仓（服务端原子化执行 + 写 TradeRecord/Run 事件）
   - `tac_flatten_all`：一键清仓（同上）
4. 验证
   - 新增 `test/test-run-card-effects-e2e.js` 覆盖：卡牌生效、回滚点、并发/幂等（至少保证“重复点击不会重复扣款/重复平仓”）

### Step 3：过程评分改造（目标：从事后读交易记录 -> 过程内规则评分）

1. 评分维度拆分与统一口径：objective / risk / execution / buildFit / violations
2. 把 `violations[]` 作为扣分主入口（Step 1 已落库）
3. 让 buildFit 有真实判据（例如：拿了趋势核但逆势频繁开仓会扣分）
4. 新增 `test/test-run-score-breakdown-e2e.js`

### Step 4：复盘与局间推荐（目标：下一局我想换什么 build）

1. 后端生成“本关三句结论”
   - 我是怎么过/怎么输的
   - 我在哪一步背离了计划
   - 下一张牌优先拿什么
2. 前端 Run 结算面板展示“下局推荐”
3. 新增 `test/test-run-replay-e2e.js`（从 DB 重建关键因果链）

### Step 5：中层目标与门禁（目标：可复刷与可追踪）

1. 当日目标（生成/刷新/达成）
2. Run 历史页与稳定性统计（连续无强平、当日 A 局数等）
3. 把 Run Alpha 专项 E2E 纳入门禁组合（至少在 `ci:quick` 或新增 `ci:run-alpha` 里可一键跑）

## 3. 当前落地状态（截至 2026-04-19）

- Step 2：已完成（趋势过滤/波动守门/持仓限制/冷静期/战术按钮 + E2E）
- Step 3：已完成（零交易 survive 不通过 + violations 扣分 + buildFit 动态化 + E2E）
- Step 4：已完成（postmortem 三句结论 + 推荐卡牌 + replay 接口与 E2E）
- Step 5：已完成（daily-goals / stats / history UI 概览 + ci:run-alpha 门禁）

## 4. 收口结论

Run Alpha 的“合同约束 -> 真实交易 -> 构筑生效 -> 过程评分 -> 复盘推荐 -> 中层目标 -> 门禁”已闭环，后续进入内容扩展与调参阶段。

## 2. 验证命令（推荐）

- 服务端：`npm run test:run-contract-live-constraints`
- Run 链路：`npm run test:run-contract-flow && npm run test:run-auto-score && npm run test:run-auto-explain`
- 快检门禁：`npm run ci:quick`
