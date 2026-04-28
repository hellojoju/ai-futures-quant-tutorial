---
title: "Multi-user Prep Step 7: CI Quick Gate Finalization (PDCA)"
date: "2026-04-17"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 7: CI Quick Gate Finalization (PDCA)

## P - Plan

### 1. 目标
1. 将 `migrate status + 并发门禁` 固化为可复用快检入口，满足 CI 与本地一键执行。
2. 清理历史数据库主副本路径，仅保留统一口径与必要备份。

### 2. 范围
1. 增加快检脚本 `ci:quick` 与配套行情种子脚本。
2. 增加 GitHub Actions 快检 workflow。
3. 删除历史主副本 `prisma/data/game.db`（保留时间戳备份）。

### 3. 非目标
1. 本轮不接入更重的全量回归链路（如 `test:stabilization`）到快检 workflow。

## D - Do

### D1（已完成）：快检门禁脚本化
1. 新增 `scripts/ci-quick.sh`：
   - 使用临时库 `/tmp/quant-ci-quick.db`
   - 执行 `prisma migrate deploy` + `prisma migrate status`
   - 启动服务并跑 `npm run test:concurrency`
2. 新增 `scripts/seed-kline-for-tests.js`，在离线场景下预置 Kline 价格，避免行情外网依赖。
3. `package.json` 增加：
   - `seed:kline`
   - `ci:quick`

### D2（已完成）：CI workflow
1. 新增 `.github/workflows/ci-quick.yml`：
   - `npm ci`
   - `npx playwright install --with-deps chromium`
   - `npm run ci:quick`

### D3（已完成）：历史副本清理
1. 删除 `prisma/data/game.db` 主副本。
2. 保留 `prisma/data/game.db.bak-20260417-211122` 作为短期回滚点。

## C - Check

### 已完成验证
1. `npm run ci:quick`：PASS
2. `npx prisma migrate status`：up to date（运行库路径为 `data/game.db`）
3. 清理后目录确认：
   - `prisma/data/` 仅保留时间戳备份文件。

## A - Act

### 当前结论
1. 快检门禁已经可本地/CI统一执行，不依赖项目正式数据库。
2. 历史主副本路径已清理，单库口径完成收口。

### 下一步
1. 观察期结束后，按需要清理历史 `.bak` 文件。
2. 视 CI 时长再决定是否把 `test:stabilization` 纳入 nightly 或 full gate。
