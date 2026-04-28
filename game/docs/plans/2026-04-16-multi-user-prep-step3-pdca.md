---
title: "Multi-user Prep Step 3: 并发写幂等与冲突回滚 (PDCA)"
date: "2026-04-16"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 3: 并发写幂等与冲突回滚 (PDCA)

## P - Plan

### 1. 目标
1. 为关键写接口建立幂等语义，避免重试/重复点击导致的重复扣款、重复发奖、重复状态推进。
2. 为并发写场景建立冲突检测与可预期的失败返回（409），为前端重试/刷新提供稳定语义。

### 2. 范围
1. 交易下单接口幂等（市价/挂单）与最小回归。
2. 输出“关键写接口幂等清单”，为 Step 4 的并发回归脚本提供用例来源。

### 3. 非目标
1. 本轮不做跨实例分布式一致性（先做单机/单库约束）。
2. 本轮不做全站幂等改造（按关键写路径分批推进）。

## D - Do

### D1（已完成）：交易下单幂等化
1. 新增 `IdempotencyRecord` 表，按 `userId + scope + key` 唯一约束存储写请求的响应快照。
2. `POST /api/trading/order`、`POST /api/trading/buy`、`POST /api/trading/sell` 支持 `x-idempotency-key`：
   - 首次请求：正常执行并写入 idempotency record
   - 重放请求：直接返回已存响应，`replayed=true`
3. 当前数据库迁移口径与历史 migrations 存在偏差，本轮先以“增表不破坏现有结构”为目标落地（后续再统一迁移流程）。
4. `DELETE /api/trading/orders/:id` 对重复撤单具备幂等语义（已撤销再次请求仍返回成功）。
5. SQLite 启动流程自动确保 `IdempotencyRecord` 表与索引存在，避免因迁移口径差异导致写链路直接不可用。

## C - Check

### 已完成验证
1. 新增 E2E：交易下单幂等重放不会重复扣款且订单 id 一致。

## A - Act

### 下一步
1. 形成“关键写接口幂等清单”：quest submit（已具备）、trading order（已具备）、撤单、策略保存、技能解锁等。
2. 进入 Step 4：并发回归脚本（并发下单/并发任务提交/并发游客转正）。
