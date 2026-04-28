---
title: "Phase 4 Step 2: 情报黑市与新闻重构 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 4 Step 2: 情报黑市与新闻重构 (PDCA)

## P - Plan

### 1. 目标
将新闻转化为带有延迟属性的“情报资产”，让“信息差”成为核心博弈点。普通玩家看到的新闻已经是过时的接盘消息，而付费玩家可以提前获知。

### 2. 范围
1. **数据库层**：修改 `schema.prisma`，在 `News` 模型中增加 `tier` (T0/T1/T2) 和 `releaseAt` 字段。新增 `UserIntel` 模型用于记录玩家购买的情报。
2. **事件引擎层**：修改 `market-sync.js`。增加 T0 情报的随机生成逻辑，同时在 `saveKline` 中实现**信息驱动行情**：当存在未公开的 T0 利好情报时，K线收盘价会受到倾向性的拉升。
3. **API 层**：新增 `/api/market/intel` 和 `/api/market/intel/buy` 接口，用于查询加密的暗网情报列表并消耗资金购买。
4. **测试层**：编写 `test-info-warfare.js` 验证信息延迟隐藏机制和情报购买解锁逻辑。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. `schema.prisma` 更新 `News` 模型并添加 `UserIntel` 模型，执行数据库迁移。
  2. `worker/market-sync.js` 增加 `generateRandomIntel` 函数，以 5% 概率生成 5 分钟后公开的 T0 内部消息。
  3. 修改 `saveKline`：若当前品种有尚未公开的 T0 情报，根据看多/看空属性，每分钟强制让 `close` 价格发生 0.2% 的倾向性偏移（行情提前计价）。
  4. `server/routes/market.js` 增加获取暗网情报接口，未购买时 `title` 和 `content` 被打码，购买后解锁真实文本。
  5. 编写并跑通了 Playwright E2E 测试 `test-info-warfare.js`。

---

## C - Check

### 验证标准
1. Prisma 编译及迁移成功。（已通过）
2. 自动化测试证实：T0 情报在 `releaseAt` 到期前，不会出现在公开的 `/api/market/status` 新闻流中。（已通过）
3. 未购买前，`/api/market/intel` 返回的 `title` 显示为 `[加密情报]...`；购买后调用 API 正确扣除 500 资金并解锁原文。（已通过）
4. T0 事件发生期间，目标品种的 K 线受到行情引擎修正，产生明确的单边行情倾向。

---

## A - Act

1. **成功点**：通过 T0/T2 和 `releaseAt` 的简单时间戳设计，完美实现了“内幕消息”与“接盘新闻”的金融世界观。玩家必须学会甄别公开新闻的滞后性。
2. **下一步计划**：进入 Phase 4 Step 3（NPC 暗黑森林引擎），让 NPC 在自己快爆仓时，利用这些新闻机制反向收割玩家。