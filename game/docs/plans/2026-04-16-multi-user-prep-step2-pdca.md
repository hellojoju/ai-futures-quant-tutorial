---
title: "Multi-user Prep Step 2: 游客转正与数据边界 (PDCA)"
date: "2026-04-16"
status: "Completed"
owner: "SOLO"
---

# Multi-user Prep Step 2: 游客转正与数据边界 (PDCA)

## P - Plan

### 1. 目标
1. 明确“游客 -> 正式账号”的身份升级路径，并保证升级后关键进度与资产不丢失。
2. 明确多用户数据边界：哪些数据必须 user-scoped、哪些允许共享或匿名态存在。
3. 为后续 Step 3/4（并发写幂等 + 并发回归脚本）提供可落地的接口契约与门禁点。

### 2. 范围
1. 游客转正的最小闭环（接口契约 + 服务端行为 + 回归脚本）。
2. 游客身份判定、生命周期与清理策略草案（只定义，不做完整工程化落地也可）。

### 3. 非目标
1. 本轮不做“已存在账号合并/绑定”（registered A 合并 guest B 的复杂冲突策略后置）。
2. 本轮不做权限/团队/组织模型。
3. 本轮不做跨实例多写一致性方案（先做单机并发与回归门禁）。

### 4. 关键决策（已确认）
1. 允许游客转正。
2. 转正采用“同一 userId 原地升级”，不创建新用户，不做跨 userId 数据合并。

### 5. 数据边界草案（Step 2 口径）
1. user-scoped：任务进度（UserProgress.questProgress）、资产与交易（orders/positions/tradeRecords）、策略（strategies）、技能/成就（userSkills/achievements）、情报（userIntels）。
2. shared/anonymous：行情数据（kline/news 等系统数据）不绑定用户。
3. guest 判定：数据库层以 `password == ''` 或 `username` 前缀 `guest_` 作为客观事实；前端展示以 session `isGuest` 为准。

## D - Do

### D1（已完成）：游客转正接口行为落地
1. `POST /api/auth/register` 在当前 session 为游客时执行“原地升级”：
   - 校验用户名唯一
   - 设置新 `username/password/nickname`
   - `req.session.regenerate()` 后绑定同一 userId，`isGuest=false`
2. 新增回归脚本覆盖“原地升级 + 进度不丢失”。

### D2（已完成）：游客生命周期策略
1. 定义过期判定：`password == ''` 且 `lastLoginAt < now - TTL`
2. 定义清理策略：定时任务 + 启动时执行一次（node-cron）
3. 定义白名单：已转正（password 非空）永不清理
4. 配置项：`GUEST_TTL_DAYS`（默认 7）、`DISABLE_GUEST_CLEANUP=true` 可关闭

## C - Check

### 已完成验证
1. 新增 E2E：游客写入进度 -> 注册转正 -> userId 不变、进度不丢失、isGuest 关闭。
2. 新增清理测试：过期游客与 UserProgress 能被清理，近期游客与正式账号不会被误删。

### 待补验证
1. 同名注册并发冲突（P2002）返回 400 的精确错误处理。
2. 旧游客 session 过期/用户已被清理时的注册行为（应提示重新进入或重新创建游客）。

## A - Act

### 当前结论
1. “游客转正”可作为默认升级路径，避免跨 userId 合并导致的数据冲突复杂度。
2. Step 3/4 可以以“同一 userId 上的并发写一致性”作为主要门禁方向。

### 下一步
1. 补齐游客清理策略并在看板中关闭“游客账号累积”风险项。
2. 定义关键写接口幂等约束清单（quest submit/trading order 等），进入 Step 3。
