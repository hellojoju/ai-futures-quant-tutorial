---
title: "Phase 3 Step 2: 交易 API 与简单撮合逻辑 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 3 Step 2: 交易 API 与简单撮合逻辑 (PDCA)

## P - Plan

### 1. 目标

基于 Phase 3 Step 1 的数据模型，实现最小可用的交易 API：玩家可以提交市价单开仓/平仓，系统按最新 K 线价格撮合成交，更新资金、持仓与成交流水，为后续前端交易终端与风控爆仓做准备。

### 2. 范围

1. 交易路由改造：重写 `server/routes/trading.js`，从旧的 `Trade` 单表实现迁移到 `Order`, `Position`, `TradeRecord` 三表结构。
2. 新增接口：
   - `POST /api/trading/order`：提交市价单（开仓/平仓，多/空）。
   - `GET /api/trading/positions`：查询当前持仓，并根据最新行情刷新浮动盈亏。
3. 兼容接口：
   - 保留 `/buy` 与 `/sell` 作为向后兼容封装（分别映射为开多与平多）。
4. 价格来源：
   - 撮合价格从 `Kline` 最新收盘价读取；若无行情数据，返回明确错误。
5. 自动化验证：
   - 新增 `test/test-trading-api.js`，通过 Playwright 注册登录后调用交易接口，覆盖：开仓 -> 查询持仓 -> 平仓。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. 改造 `server/routes/trading.js`：使用 `Order`, `Position`, `TradeRecord` 三表实现交易全生命周期，撮合价来自 `Kline` 最新收盘价。
  2. 新增 `POST /api/trading/order`：支持 `LONG/SHORT` + `OPEN/CLOSE` 的市价撮合，自动更新资金、持仓、委托与成交流水。
  3. 改造 `GET /api/trading/positions`：返回持仓并刷新 `unrealizedPnl`（基于最新行情）。
  4. 修复 `server/routes/user.js`：将用户聚合数据的交易记录来源从旧 `Trade` 表迁移到 `TradeRecord`。
  5. 新增 `test/test-trading-api.js`：使用 Playwright 注册登录后调用交易 API，覆盖开仓/平仓与持仓查询。
  6. 更新 `package.json`：增加 `test:phase3`。

---

## C - Check

### 验证标准

1. `POST /api/trading/order` 在已登录状态下可正常开仓/平仓，返回结构稳定。（已通过）
2. `GET /api/trading/positions` 可返回持仓，并包含根据最新行情计算的 `unrealizedPnl`。（已通过）
3. `TEST_PORT=3002 node test/test-trading-api.js` 运行通过。（已通过）

---

## A - Act

1. **成功点**：交易链路完成了“行情 -> 撮合 -> 资金/持仓 -> 流水”的最小闭环，为 Phase 3 后续的前端交易终端与爆仓风控提供了稳定 API 面。
2. **风险点**：当前保证金与合约乘数仍是简化模型（默认乘数 1），后续可在 Phase 3 Step 4 引入合约乘数与维持保证金率。
3. **下一步计划**：进入 Phase 3 Step 3（前端交易终端），在工位/交易大厅提供真实下单 UI 与持仓面板。
