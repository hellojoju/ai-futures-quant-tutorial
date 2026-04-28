---
title: "Multi-user Prep Step 5: Prisma Migration Alignment (PDCA)"
date: "2026-04-17"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 5: Prisma Migration Alignment (PDCA)

## P - Plan

### 1. 目标
1. 收敛 `prisma/schema.prisma` 与 `prisma/migrations` 的历史分叉，避免新环境初始化后出现缺表/字段不一致。
2. 保留旧交易表数据可迁移路径（`Trade -> TradeRecord`），并补齐多人化阶段新增表结构。

### 2. 范围
1. 新增一条对齐迁移，将旧迁移链升级到当前运行时 schema。
2. 对“已提前手工演进过结构”的当前数据库执行一次 `migrate resolve`，避免误执行重复迁移。
3. 在临时空库验证 `migrate deploy` 可完整跑通。

### 3. 非目标
1. 本轮不改业务代码路径。
2. 本轮不统一数据库文件路径口径（`data/game.db` 与 `prisma/data/game.db` 的历史歧义留到下一轮）。

## D - Do

### D1（已完成）：新增对齐迁移
1. 新增迁移文件：
   - `prisma/migrations/20260417173000_align_runtime_schema/migration.sql`
2. 迁移内容：
   - `User.virtualMoney -> User.money`，并补齐用户 JSON 状态字段。
   - 新增交易拆分表：`Order`、`Position`、`TradeRecord`。
   - 新增情报与幂等表：`News`、`UserIntel`、`IdempotencyRecord`。
   - 迁移旧交易数据：`Trade -> TradeRecord`（基础映射后回收旧表）。
   - `Kline` 唯一键调整为 `(code, timestamp)`。

### D2（已完成）：当前数据库对齐状态处理
1. 当前数据库已处于新结构，新增迁移会处于 pending。
2. 执行：
   - `npx prisma migrate resolve --applied 20260417173000_align_runtime_schema`
3. 结果：当前库迁移历史与实际结构一致，避免误跑重复 DDL。

## C - Check

### 已完成验证
1. 迁移链与 schema 对齐验证：
   - `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --script`
   - 结果：`empty migration`
2. 当前数据库状态验证：
   - `npx prisma migrate status`
   - 结果：`Database schema is up to date!`
3. 空库部署回归验证（临时库）：
   - `DATABASE_URL="file:/tmp/prisma-migrate-align-test.db" npx prisma migrate deploy`
   - `DATABASE_URL="file:/tmp/prisma-migrate-align-test.db" npx prisma migrate status`
   - 结果：3 条迁移全量应用成功，状态 up to date。

## A - Act

### 当前结论
1. `schema` 与 `migrations` 的结构分叉已收敛，后续新环境可通过 `migrate deploy` 得到完整运行结构。
2. 对“历史已提前演进结构”的环境，需一次性执行 `migrate resolve` 以跳过重复迁移。

### 下一步
1. 统一数据库文件路径口径（明确是否收敛到 `data/game.db`，避免 `prisma/data/game.db` 歧义）。
2. 将 `migrate status` 与核心回归脚本纳入 CI 门禁。
