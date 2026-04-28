---
title: "Phase 2 实施手册（真实行情联动）"
date: "2026-04-10"
status: "In Progress"
owner: "Codex"
---

# Phase 2 实施手册（真实行情联动）

## 目标

1. 用真实行情数据驱动交易大厅和市场概览，替代 mock 数据作为主数据源。
2. 建立稳定的数据同步与读取链路：Worker -> Prisma(Kline) -> API -> 前端展示。
3. 为后续“真实新闻 + NPC 情绪噪音”奠定同一套数据管线与回归验证。

## Step 1：真实行情数据底座（Kline 可靠落库）

入口文档：`docs/plans/2026-04-10-phase2-step1-real-market-sync-pdca.md`

交付物：
1. 修正 `Kline` 的唯一键：从 `timestamp` 单列唯一改为 `(code, timestamp)` 复合唯一。
2. 修正 `worker/market-sync.js` 的 upsert where 条件，避免多品种写入互相覆盖。
3. 扩展市场 API：
   - `/api/market/quotes/:code` 最新报价
   - `/api/market/klines/:code?limit=` 最近K线
   - `/api/market` 市场概览优先真实数据
4. 回归脚本：`test/test-kline-uniqueness.js`

## Step 2：真实新闻快讯（信息层）

交付物（计划）：
1. Worker 拉取新闻快讯（可配置数据源与降级策略）
2. 工位/手机加入新闻滚动条与“信息可信度”标签
3. 复盘记录新闻影响（玩家是否被噪音带节奏）

## Step 3：NPC 动态反应（情绪层）

交付物（计划）：
1. NPC 台词从静态脚本升级为“行情/新闻驱动的模板系统”
2. 支持不同 NPC 性格对同一行情给出不同解读，形成信息不对称

## Step 4：回归与验收

交付物（计划）：
1. Phase 2 E2E 用例补齐（包含真实数据落库与展示）
2. 更新验证清单与交接文档

