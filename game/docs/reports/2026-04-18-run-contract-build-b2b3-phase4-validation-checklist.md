---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 4 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 4 验证清单

## 1. 自动判定与算分（核心）
- [x] attempt.finish 传 `passed: null` 时，响应的 passed 为 boolean
- [x] attempt.finish 未传 `score/grade` 时，后端会自动写入 score/grade
- [x] scoreBreakdown 四分项与 total 写入可解释且范围合理

## 2. UI 一键结算
- [x] Run 面板仅一个 “自动结算” 按钮可跑通 1 关 → 选牌 → 下一合同

## 3. 自动化验证
- [x] `npm run test:run-auto-explain` => PASS
- [x] `npm run test:run-auto-score` => PASS
- [x] `npm run test:run-ui-smoke` => PASS

## 4. 回归门禁
- [x] `npm run ci:quick` => PASS

