---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 1 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 1 验证清单

## 1. 功能链路（后端闭环）
- [x] `GET /api/run/:runId/next-contract` 可返回合同模板，重复调用不会刷合同（metadata 发牌记录生效）
- [x] `POST /api/run/:runId/contract/:templateId/start` 会消费发牌记录并写入合同历史
- [x] `POST /api/run/:runId/contract/:attemptId/finish` 会规范化 `scoreBreakdown`
- [x] `POST /api/run/:runId/next-choice` 返回三选一候选，重复调用不会刷牌（metadata 发牌记录生效）
- [x] `POST /api/run/:runId/choice` 必须带 `dealId` 且 `cardId` 必须在候选内

## 2. 自动化验证
- [x] `npm run test:run-contract` => PASS
- [x] `npm run test:run-contract-flow` => PASS

## 3. 回归门禁（不退化）
- [x] `npm run ci:quick` => PASS

## 4. 稳定性
- [x] 并发门禁中 `page.goto` 不再依赖 `networkidle`，避免外部资源与前端心跳导致的 flaky

