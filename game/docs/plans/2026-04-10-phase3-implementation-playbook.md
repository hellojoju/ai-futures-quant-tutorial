---
title: "Phase 3 实施手册（交易与结算系统）"
date: "2026-04-10"
status: "Planned"
owner: "Codex"
---

# Phase 3 实施手册（交易与结算系统）

## 目标

1. 将玩家的“资金”与真实的“持仓/盈亏”解耦并重建，建立真实的**订单与撮合清算模型**。
2. 基于 Phase 2 提供的数据底座，实现真实的“买入/卖出/做多/做空”操作。
3. 建立“风控与爆仓”机制：当保证金不足或单笔亏损超过阈值时，触发老王没收资金或强制平仓。

## Step 1：订单与持仓数据模型 (Order & Position)

- **目标**：在 `schema.prisma` 中新增 `Order`（委托单）、`Position`（持仓单）以及 `TradeHistory`（历史成交）模型。
- **任务**：
  - 更新 Prisma 模型。
  - 编写 CRUD 测试逻辑。

## Step 2：交易 API 与撮合逻辑 (Trading Engine)

- **目标**：实现简单的市价单撮合（当前 K 线最新价成交），更新资金和持仓。
- **任务**：
  - 开发 `/api/trading/order` 下单接口。
  - 开发 `/api/trading/positions` 查询持仓接口。
  - 更新 `GameState` 以管理保证金与可用资金。

## Step 3：前端交易终端 (Trading Terminal)

- **目标**：在工位（Desk）或交易大厅（Trading Floor）增加实际的买卖交互面板。
- **任务**：
  - 开发带输入杠杆倍数、手数、止损/止盈的下单面板。
  - 实时根据行情 API 更新持仓浮动盈亏（Floating PnL）。

## Step 4：风控引擎与爆仓结算 (Risk Control & Margin Call)

- **目标**：行情更新时，实时计算所有用户持仓。如果触及平仓线（维持保证金），触发爆仓。
- **任务**：
  - 修改 `worker/market-sync.js`，在价格变动时遍历有效持仓，计算浮亏。
  - 如果爆仓，写入平仓记录，并通过系统通知或老王聊天（Phase 2 机制）发送破产信息。

## Step 5：集成与回归 (Regression)

- **目标**：跑通全量端到端交易测试。
- **任务**：
  - 编写自动化脚本 `test-trading-e2e.js`：建仓 -> 行情反向拉动 -> 触发止损/爆仓。
