---
title: "Multi-user Prep Step 4: 多用户并发最小回归脚本 (PDCA)"
date: "2026-04-16"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 4: 多用户并发最小回归脚本 (PDCA)

## P - Plan

### 1. 目标
1. 建立“多人化前”最小并发回归门禁：验证 session 隔离、关键写接口幂等与并发重放语义。
2. 为 Step 3 的幂等与冲突回滚策略提供可执行证据，而不是只停留在设计口径。

### 2. 范围
1. 并发游客会话（两个独立浏览器上下文）初始化成功。
2. 并发交易下单：同一用户同一 `x-idempotency-key` 并发请求，订单不重复、余额不重复扣减。
3. 并发任务提交：同一用户同一 `x-idempotency-key` 并发提交，至少一笔命中重放语义，任务最终完成。
4. 并发游客转正：同一游客会话并发注册，至少一笔命中重放语义且最终为正式账号。
5. 并发撤单：同一挂单并发撤销，不允许重复返还保证金。

## D - Do

### D1（已完成）：并发回归脚本
1. 新增 `test/test-concurrency-e2e.js`（总门禁聚合脚本）：
   - 串行执行每条并发链路的独立脚本，并在首个失败点快速退出
2. 新增独立链路脚本：
   - `test/test-concurrency-session-isolation-e2e.js`
   - `test/test-concurrency-trading-idempotency-e2e.js`
   - `test/test-concurrency-quest-submit-e2e.js`
   - `test/test-concurrency-guest-upgrade-e2e.js`
   - `test/test-concurrency-cancel-order-e2e.js`
3. 抽取共享 helper：
   - `test/helpers/concurrency-e2e-helpers.js`

### D2（已完成）：并发回归脚本拆分
1. 将原“一体化并发脚本”拆分为“每条链路独立脚本 + 总门禁聚合脚本”：
   - 两个独立上下文各自初始化游客会话（验证 session 隔离）
   - 并发下单（同 key）：命中重放且订单 id 一致
   - 并发任务提交（同 key）：命中重放且任务最终完成
   - 并发游客转正：命中重放且最终 `isGuest=false`
   - 并发撤单：保证金不重复返还
2. 在 `package.json` 增加独立脚本入口：
   - `test:concurrency:session`
   - `test:concurrency:trading`
   - `test:concurrency:quest`
   - `test:concurrency:upgrade`
   - `test:concurrency:cancel`

## C - Check

### 已完成验证
1. `npm run test:concurrency` 可跑通（聚合门禁）
2. 独立链路脚本可单独执行并定位失败点

## A - Act

### 下一步
1. 进入下一轮：对齐 Prisma migrations 流程，收敛 `schema.prisma` 与历史 migration 口径分叉。
2. 基于拆分后的脚本规划 CI 分层门禁（快检/全量）。
