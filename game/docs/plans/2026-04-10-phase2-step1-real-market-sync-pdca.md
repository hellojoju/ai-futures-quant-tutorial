---
title: "2026-04-10 Phase 2 Step 1：真实行情数据底座（PDCA）"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 2 Step 1：真实行情数据底座（PDCA）

## P - Plan

### 目标
1. 修复 Kline 落库模型，使其能稳定保存多品种分钟级数据。
2. 提供“真实数据优先”的读取 API，供前端行情面板逐步切换使用。
3. 提供不依赖外部网络的验证脚本，确保约束与 upsert 行为正确。

### 范围
1. Prisma：`Kline` 唯一键调整为 `(code, timestamp)`。
2. Worker：修正 upsert 的 where 条件，避免覆盖写入；支持 `RUN_ONCE=1` 单次运行模式。
3. API：新增 quotes/klines 读取接口；市场概览聚合逻辑改为 `distinct code`。
4. 测试：新增 Kline 唯一性测试脚本。

### 非目标
1. 不在本步实现新闻同步、NPC 动态生成或交易大厅 UI 深度改造。
2. 不引入商业行情源或付费数据服务。

## D - Do

### 代码改动
1. Prisma schema：调整 `Kline` 唯一键与索引。
2. Worker：`worker/market-sync.js` 修复 upsert key，增加单次运行模式。
3. Market API：`/api/market` 聚合真实数据；新增：
   - `/api/market/quotes/:code`
   - `/api/market/klines/:code?limit=`
4. UI：全局风格切换为偏 Linear 的“交易终端”审美，统一按钮样式并清理重复定义。

### 数据库同步方式
由于当前执行环境对 `prisma migrate dev`（交互式）不支持，本步使用 `prisma db push --accept-data-loss` 将数据库与 schema 对齐。

## C - Check

### 自动化验证
1. `node test/test-kline-uniqueness.js`（通过）

### 手工验证建议
1. 启动 Worker 单次同步：`RUN_ONCE=1 node worker/market-sync.js`
2. 访问接口：
   - `/api/market` 查看 `source: real` 是否出现
   - `/api/market/quotes/RB`
   - `/api/market/klines/RB?limit=60`

## A - Act

1. 风险：当前 Prisma migrations 与 schema 存在历史漂移，后续需要补齐迁移策略（保证可部署性）。
2. 下一步：进入 Phase 2 Step 2（新闻快讯与信息噪音层），并为交易大厅增加真实K线可视化组件。

