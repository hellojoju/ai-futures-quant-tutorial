---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 5 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 5 验证清单

## 1. 内容与节奏
- [x] `contracts.json` 含 `kind=CONTRACT|EVENT`，rookie 模板数量充足（≥18）
- [x] `cards.json` 卡牌数量充足（≥30），包含 rarity/互斥组/唯一性字段
- [x] 每 2 关触发 EVENT 合同（见 E2E）

## 2. 抽取稳定性与规则强制
- [x] 记录发牌历史（choiceDealHistory）
- [x] 最近 2 次发牌不重复（未拥有时）
- [x] 稀有度配额生效（R<=1、U<=2）
- [x] 互斥组后端强制校验生效

## 3. 回撤解释
- [x] drawdownApprox 基于 TradeRecord 序列计算（非 pnl 近似）

## 4. 自动化验证
- [x] `npm run test:run-event-node` => PASS
- [x] `npm run test:run-auto-explain` => PASS
- [x] `npm run test:run-auto-score` => PASS
- [x] `npm run test:run-ui-smoke` => PASS
- [x] `npm run ci:quick` => PASS

