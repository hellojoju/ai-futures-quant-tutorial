---
title: "Run Alpha：主循环收口与真实接线 (PDCA)"
date: "2026-04-18"
status: "In Progress"
owner: "SOLO"
---

# Run Alpha：主循环收口与真实接线 (PDCA)

## P - Plan

### 背景

当前项目的核心问题不是系统不足，而是系统分裂：

1. 主线任务与真实交易并非同一规则体系
2. Run 合同与构筑尚未真正作用于真实下单
3. 评分、复盘、成长、排行榜尚未统一服务于主循环

### 目标

在现有基础上完成 `Run Alpha`，把项目收口为：

1. `Run 挑战` 成为玩家每日主玩法
2. `主线任务` 成为教学与解锁层
3. Run 的合同、交易、风控、结算、构筑形成真实闭环

### 非目标

1. 不扩新的大章节内容
2. 不扩多人/赛季系统
3. 不做高阶沙盒模式
4. 不继续增加未接线的展示型组件

### 范围边界

本轮仅覆盖：

1. `server/routes/run.js`
2. `server/routes/trading.js`
3. `server/services/run-engine.js`
4. `server/services/risk-engine.js`
5. `public/js/components/run-panel.js`
6. `public/js/components/trading-terminal.js`
7. `public/js/scenes/desk-scene.js`
8. `public/js/scenes/library-scene.js`
9. `data/contracts.json`
10. `data/cards.json`
11. `test/test-run-*.js`

### 核心交付

1. 合同限制接入真实交易校验
2. 首批高价值卡牌接入真实交易/风控/评分
3. Run 评分改为可解释过程评分
4. Run 复盘与局间推荐可用
5. 当日目标与 Run 历史可用

### 拆分阶段

#### Step 1：合同限制强校验

交付：

1. 交易入口读取当前活动合同
2. 校验杠杆、手数、订单类型、止损要求
3. 非法交易写入违规事件

DoD：

1. 前端绕不过后端限制
2. 合同文案与真实限制一致

#### Step 2：构筑效果首批接线

首批接线卡牌：

1. `mod_hard_stop`
2. `mod_limit_leverage`
3. `mod_position_limit`
4. `mod_breath`
5. `mod_trend_filter`
6. `mod_volatility_guard`
7. `tac_reduce_half`
8. `tac_flatten_all`

DoD：

1. 每张卡要么改交易可用动作，要么改风控结果，要么改评分
2. 不允许只显示描述不生效

#### Step 3：过程评分改造

交付：

1. 目标达成评分
2. 风控纪律评分
3. 执行纪律评分
4. 构筑契合评分
5. 违规事件扣分

DoD：

1. 零交易不能轻易通过 `survive`
2. 构筑契合不再固定加分
3. 评分明细能解释最终 grade

#### Step 4：复盘与局间推荐

交付：

1. 合同结算面板增加失败标签
2. Run 结算增加“下局推荐”
3. 工位展示当日目标与历史摘要

DoD：

1. 玩家能看懂自己输在哪里
2. 玩家知道下一局应该改什么

#### Step 5：中层目标与门禁

交付：

1. 当日目标
2. Run 历史页
3. 稳定性统计
4. E2E 门禁

DoD：

1. 支持验证连续无强平、连续达标、当日 A 级局数
2. `ci:quick` 能覆盖 Run Alpha 关键链路

### 风险与回滚

风险：

1. 把 Run 规则直接接到交易入口，容易引入现有交易回归
2. 卡牌效果散落在多处，可能形成新的隐性分叉
3. 评分一旦接入过深，旧测试会大量失稳

控制：

1. 所有 Run 限制只在检测到活动合同时生效
2. 用单一 `run context` 结构传递约束，避免多处分散判断
3. 每完成一步就补独立 E2E，不等到最后

回滚：

1. 保留 Run Alpha 接线前的评分与约束逻辑开关
2. 若回归严重，先关闭构筑实战效果，保留合同强约束

### 验证方案

必须新增或更新：

1. `test/test-run-contract-live-constraints-e2e.js`
2. `test/test-run-card-effects-e2e.js`
3. `test/test-run-score-breakdown-e2e.js`
4. `test/test-run-history-e2e.js`
5. `test/test-run-replay-e2e.js`

必须通过：

1. `npm run ci:quick`
2. `npm run test:run-contract-flow`
3. `npm run test:run-auto-score`
4. `npm run test:run-event-node`
5. 新增 Run Alpha 专项 E2E

---

## D - Do

- Step 1：合同限制强校验（已完成）
  1. 新增 Run 活动上下文解析：从 `RUNNING Run + IN_PROGRESS Attempt` 解析当前合同与构筑约束，并计算“有效约束”（合同约束 + 部分卡牌修正）
  2. 交易入口接入约束强校验（后端裁决）：
     - `maxLeverage` / `maxQuantity`
     - `allowedOrderTypes`（若合同配置）
     - `requiredStopLoss`（若合同/卡牌要求）
     - `forbidAddPosition` / `forbidReverse`（若合同配置）
  3. 非法交易尝试写入 `ContractAttempt.runtimeSummary.violations[]`（用于后续过程评分/复盘）
  4. 交易终端支持止损/止盈输入并透传到后端（为 `requiredStopLoss` 与后续模块接线预留）
  5. 风控引擎支持持仓 `stopLossPrice` / `takeProfitPrice` 触发（写入 `TradeRecord.action=STOP_LOSS/TAKE_PROFIT`）
- Step 2：构筑效果首批接线（已完成）
  1. 已接线（基础版）：
     - `mod_hard_stop` => `requiredStopLoss=true`
     - `mod_limit_leverage` / `core_guardrail` => 下调有效 `maxLeverage`
     - `mod_position_limit` => `forbidAddPosition=true` + 下调有效 `maxQuantity`（禁止同方向加仓 + 限制单笔/总手数上限）
     - `mod_trend_filter` => 基于 K 线趋势方向限制开仓方向（硬限制）
     - `mod_volatility_guard` => 波动过高时锁杠杆（当前实现：高波动阈值触发后强制 `maxLeverage=1`）
     - `tac_reduce_half` / `tac_flatten_all` => 新增战术执行 API（后端原子化平仓，并写入 Order/TradeRecord）
     - `mod_breath` => 连续亏损触发冷静期（冷静期内禁止开仓）
- Step 3：过程评分改造（已完成）
  1. 已落地：
     - `survive` 目标：零交易直接判定不通过（修复“躺平也能过”）
     - `违规事件扣分`：根据 `violationsCount` 生成 `violations` 罚分并参与 total 计算
     - `buildFit` 动态化：根据部分核心卡/模块与行为（止损、盈亏、交易次数）生成构筑契合分
     - attempt.finish 合并 runtimeSummary，避免覆盖丢失 `violations[]`
- Step 4：复盘与局间推荐（已完成）
  1. 已落地：
     - 合同结算生成“三句结论”（postmortem）与推荐选牌列表，并写入 `runtimeSummary.postmortem`
     - Run 面板展示 postmortem 与推荐卡牌名称
     - 新增 replay：`GET /api/run/:runId/replay`（从 DB 聚合 attempts/violations/trades/timeline）
- Step 5：中层目标与门禁（已完成）
  1. 已落地：
     - 当日目标：`GET /api/run/daily-goals`
     - Run 统计：`GET /api/run/stats`
     - Run 历史：`GET /api/run/history`
     - UI：Run 面板新增概览卡片；工位新增 Run Alpha 概览卡片
     - 门禁集合：`npm run ci:run-alpha`

---

## C - Check

- Step 1 验证（已通过）
  1. `npm run test:run-auto-explain` => PASS（并修复为读取合同 `maxLeverage` 后再下单）
  2. `npm run test:run-contract-flow` => PASS
  3. `npm run test:run-auto-score` => PASS
  4. `npm run test:run-contract-live-constraints` => PASS（新增）
- Step 2 验证（已通过）
  1. `npm run test:run-card-effects` => PASS（覆盖趋势过滤/波动守门/一键清仓/冷静期）
- Step 3 验证（已通过）
  1. `npm run test:run-score-breakdown` => PASS（覆盖：零交易 survive 不通过 + violations 扣分）
- Step 4 验证（已通过）
  1. `npm run test:run-postmortem` => PASS（覆盖：postmortem 三句结论 + 推荐卡牌）
- Step 5 验证（已通过）
  1. `npm run test:run-daily-goals` => PASS（覆盖：daily-goals + stats 基本结构与可用性）
  2. `npm run test:run-replay` => PASS（覆盖：replay 聚合输出）
  3. `npm run test:run-history` => PASS（覆盖：history 返回与包含最新 Run）
  4. `npm run ci:run-alpha` => PASS（Run Alpha 全链路门禁集合）

---

## A - Act

- 预期改进动作：
  1. 若单局闭环成立，则再扩 `skilled` 难度与更多事件合同。
  2. 若复盘仍无法驱动复玩，优先增强“局间推荐”和“中层目标”，而不是继续扩合同数量。
