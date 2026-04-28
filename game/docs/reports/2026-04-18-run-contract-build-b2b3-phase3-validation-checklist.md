---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 3 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 3 验证清单

## 1. 自动结算 explain（核心）
- [x] attempt.finish 未提供 explain 时，后端会自动补齐 explain
- [x] attempt 窗口内发生过真实交易时，explain.trades > 0
- [x] explain.pnl 可用（moneyEnd - moneyStart），数值合理
- [x] explain.hadStopLoss / explain.liquidated 能在至少一种信号下判定（缺字段时不崩）

## 2. 构筑约束（后端强制）
- [x] 同一 Run 只能拥有 1 张 Core（不同 cardId 拒绝；同 cardId 允许升级）
- [x] Module 上限 6、Tactic 上限 3，超限拒绝
- [x] 选牌必须来自 `next-choice` 候选（dealId+cardId 校验）

## 3. UI 体验（最小）
- [x] Run 面板默认无需手动输入也可结算并进入选牌
- [x] 结算面板能展示 explain 的关键字段（回撤/次数/止损/强平），pnl/drawdownApprox 已落库可用于后续展示

## 4. 自动化验证
- [x] 新增 E2E：attempt 窗口内完成一次真实交易后结算，校验 explain 字段写入（`npm run test:run-auto-explain`）
- [x] `npm run ci:quick` => PASS
