---
title: "Phase 3 Step 4: 风控引擎与爆仓结算 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 3 Step 4: 风控引擎与爆仓结算 (PDCA)

## P - Plan

### 1. 目标

在行情更新时实时评估玩家持仓的保证金安全性：当持仓权益跌破维持保证金阈值时，触发强制平仓（爆仓），写入交易流水并更新资金与持仓状态，为“破产重置”和 NPC 情绪反馈打基础。

### 2. 范围

1. 新增 `risk-engine` 服务：对指定合约的所有 `OPEN` 持仓进行估值与风控判断。
2. 在 `worker/market-sync.js` 中接入：每次成功保存最新 K 线后，调用风控引擎刷新浮盈与爆仓。
3. 爆仓结算策略（简化版）：
   - 持仓权益 `equity = margin + unrealizedPnl`
   - 维持保证金 `maintenance = margin * 0.5`
   - 当 `equity <= maintenance` 时触发爆仓，生成 `TradeRecord(action=LIQUIDATE)` 并把剩余权益返还到 `user.money`（不足则归零）。
4. 自动化验证：
   - 新增 `test/test-liquidation.js`，构造一个可爆仓的持仓，调用风控引擎并断言：持仓状态变为 `LIQUIDATED`，用户资金变化正确，交易流水写入成功。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. 新增 `server/services/risk-engine.js`：对指定合约的 `OPEN` 持仓按最新价格刷新 `unrealizedPnl` 并判断是否触发爆仓。
  2. 修改 `worker/market-sync.js`：每次成功 upsert K 线后调用风控引擎，自动更新持仓并在触发爆仓时写入 `TradeRecord(action=LIQUIDATE)`。
  3. 新增 `test/test-liquidation.js`：构造可爆仓持仓并断言持仓状态、资金结算与交易流水正确。

---

## C - Check

### 验证标准

1. `risk-engine` 能够正确刷新 `unrealizedPnl` 并在阈值条件下爆仓。（已通过）
2. `worker/market-sync.js` 在保存 K 线后会触发风控评估。（已接入）
3. `node test/test-liquidation.js` 通过。（已通过）

---

## A - Act

1. **成功点**：爆仓结算已具备可复用的服务层实现，可被 worker 触发，避免把风控逻辑写死在路由里。
2. **下一步计划**：进入 Phase 3 Step 5（集成与回归），把 Phase 3 的模型、API、UI、风控跑通一键回归，并补上爆仓后的 NPC/系统提示。
