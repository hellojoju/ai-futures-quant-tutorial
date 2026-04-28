---
title: "Phase 4 Step 1: 交易基建扩建 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 4 Step 1: 交易基建扩建 (PDCA)

## P - Plan

### 1. 目标
打破大资金市价交易的“无摩擦”体验，引入限价单 (LIMIT)、止损条件单 (STOP) 以及滑点 (Slippage) 机制，为后续更深度的交易策略打下基础。

### 2. 范围
1. **数据库层**：修改 `schema.prisma`，扩展 `Order` 和 `TradeRecord` 结构。
2. **API与风控层**：修改 `trading.js` 处理挂单逻辑与市价单的滑点计算；修改 `risk-engine.js` 使其在每次行情更新时自动撮合挂单。
3. **前端 UI 层**：在 `trading-terminal.js` 中新增订单类型选择器和触发价输入框，并展示“当前挂单”列表，支持撤单。
4. **测试层**：编写全链路测试脚本 `test-advanced-orders.js`。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. `schema.prisma` 增加 `stopPrice`, `takeProfitPrice`, `type`，增加 `slippage` 字段。执行 `npx prisma db push`。
  2. `trading.js` 重构为 `placeOrder` 函数，支持 `MARKET`, `LIMIT`, `STOP` 三种类型。如果是 `MARKET` 单，则计算 `slippageRate = (quantity / 10) * 0.0005`，成交价向不利方向偏移。新增 `/api/trading/orders/pending` 和撤单接口。
  3. `risk-engine.js` 增加 `processPendingOrders` 逻辑，随 K 线刷新自动触发限价/止损单。
  4. 前端 `trading-terminal.js` 更新，增加类型按钮和触发价网格，增加订单列表渲染和撤单逻辑。
  5. 编写并跑通 `test-advanced-orders.js`。

---

## C - Check

### 验证标准
1. Prisma Schema 编译通过，无报错。（已通过）
2. 限价单挂单后状态为 `PENDING`，触发后自动转化为 `FILLED` 并生成持仓。（已通过）
3. 大额市价单测试（100手）正确产生了 0.5% 的滑点惩罚，成交价发生了劣势偏移。（已通过）
4. UI 能正常切换订单类型和输入价格。（已通过）

---

## A - Act

1. **成功点**：成功引入了“摩擦成本”概念。玩家的资金量越大，滑点惩罚越严重，逼迫玩家使用限价单和拆单策略。
2. **下一步计划**：进入 Phase 4 Step 2（情报黑市与新闻重构），将新闻升级为带有延迟和分级属性的“情报资产”。