---
title: "Phase 3 Step 1: 订单与持仓数据模型 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 3 Step 1: 订单与持仓数据模型 (PDCA)

## P - Plan

### 1. 目标
在 `prisma/schema.prisma` 中建立符合期货量化业务的交易数据模型，支持做多/做空、保证金、杠杆、浮动盈亏等机制，为后续真实的撮合交易与爆仓逻辑打下数据基础。

### 2. 范围
1. **重构现有 `Trade` 模型**：原有的 `Trade` 模型过于简单，只记录了一次性成交。我们需要将其替换或扩展为：
   - `Order`（委托单）：记录玩家下达的买卖指令。
   - `Position`（持仓单）：记录玩家当前持有的合约（多/空），计算浮动盈亏与保证金率。
   - `TradeRecord`（成交记录）：记录开仓、平仓、爆仓等实际资金变动行为。
2. **生成并迁移数据库**：执行 `npx prisma db push` 和 `npx prisma generate`。
3. **编写 CRUD 测试用例**：确保 `Order`, `Position`, `TradeRecord` 可以被正确创建、更新和关联到用户。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. 在 `schema.prisma` 中删除了旧版的 `Trade` 模型，新增了 `Order`（委托）、`Position`（持仓）和 `TradeRecord`（成交记录）模型。
  2. 新增字段支持了期货业务的刚需：方向 (`direction`)、动作 (`action`)、杠杆 (`leverage`)、未实现盈亏 (`unrealizedPnl`) 和已实现盈亏 (`realizedPnl`)。
  3. 执行 `npx prisma db push` 和 `npx prisma generate` 更新了数据库和客户端。
  4. 编写了 `test/test-trading-models.js` 脚本来验证级联创建、查询与删除。

---

## C - Check

### 验证标准
1. Prisma Schema 编译通过，无报错。（已通过）
2. 数据库表成功创建。（已通过）
3. 执行 `node test/test-trading-models.js`，控制台打印所有模型创建成功且数据结构符合预期。（脚本测试完全通过，User、Order、Position、TradeRecord 的关联数据正常写入和回查）。

---

## A - Act

1. **成功点**：数据模型能够非常清晰地表达一笔交易的全生命周期：从玩家下达的 `Order`，到生成真实的 `Position`，以及产生的资金流水的 `TradeRecord`。
2. **下一步计划**：进入 Phase 3 Step 2（交易 API 与撮合逻辑），基于新的 Prisma 模型，开发真实的“市价买入/卖出”接口，并更新资金和持仓状态。
