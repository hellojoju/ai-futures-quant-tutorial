---
title: "Multi-user Prep Step 6: SQLite DB Path Unification (PDCA)"
date: "2026-04-17"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 6: SQLite DB Path Unification (PDCA)

## P - Plan

### 1. 目标
1. 统一 SQLite 数据库路径到单一口径，消除 `data/game.db` 与 `prisma/data/game.db` 的认知混淆。
2. 在不丢失当前运行数据的前提下完成切换，并保留可回滚备份。

### 2. 范围
1. 将运行时路径统一到项目根目录 `data/game.db`。
2. 更新环境变量配置与示例配置。
3. 执行最小回归验证（迁移状态 + 数据读写脚本）。

### 3. 非目标
1. 本轮不删除历史库文件（保留回滚窗口）。
2. 本轮不做跨实例数据库方案改造。

## D - Do

### D1（已完成）：路径切换与数据迁移
1. 备份：
   - `data/game.db.bak-20260417-211122`
   - `prisma/data/game.db.bak-20260417-211122`
2. 将当前在用库 `prisma/data/game.db` 同步到 `data/game.db`。
3. 更新 `.env`：
   - `DATABASE_URL="file:../data/game.db"`
   - 说明：该路径相对 `prisma/schema.prisma` 解析。

### D2（已完成）：配置口径同步
1. 更新 `.env.example`，补齐 `DATABASE_URL` 并对齐到 `file:../data/game.db`。

## C - Check

### 已完成验证
1. `npx prisma migrate status`：
   - Datasource 显示 `file:../data/game.db`
   - 状态为 `Database schema is up to date!`
2. `npx prisma migrate diff --from-url "file:./data/game.db" --to-schema-datamodel prisma/schema.prisma --script`：
   - 结果为 empty migration。
3. `npm run test:guest-cleanup`：
   - PASS（验证数据库读写链路正常）。

## A - Act

### 当前结论
1. 运行库路径已统一为 `data/game.db`，双库路径歧义已解除。
2. 已保留双份备份，具备快速回滚条件。

### 下一步
1. 确认观察期后，决定是否清理 `prisma/data/game.db` 历史副本（建议先保留 1-2 天）。
2. 将 `migrate status` 与核心回归脚本纳入 CI 快检门禁。
