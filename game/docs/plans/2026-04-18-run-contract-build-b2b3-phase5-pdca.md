---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 5 内容扩充 + 重复保护/稀有度配额 + 事件节点关 + 回撤改进 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 5 内容扩充 + 重复保护/稀有度配额 + 事件节点关 + 回撤改进 (PDCA)

## P - Plan
- 目标：一次性把“可刷内容量 + 抽取稳定性 + 节奏节点 + 风控解释精度”补齐到可持续迭代的版本。
- 范围：
  1. 扩充合同与卡牌内容（B2 为主、B3 辅助）。
  2. 加入重复保护与稀有度配额（避免刷牌/刷稀有）。
  3. 引入事件节点关（每 2 关一个 EVENT 合同）。
  4. 改进 drawdown 近似（从 pnl 近似升级为基于 TradeRecord 序列的 peak-to-trough）。
- 验证：新增 E2E 覆盖 EVENT 节点与核心链路，回归 `ci:quick`。

---

## D - Do
- 已完成：
  1. 内容扩充：
     - `data/contracts.json` 扩充为 18 个 rookie 模板，并区分 `kind: CONTRACT|EVENT`。
     - `data/cards.json` 扩充为 30+ 卡牌，并加入 `rarity`、`exclusiveGroup`、`uniquePerRun` 等字段（B2 风控为主）。
  2. 合同节点节奏：
     - `GET /api/run/:runId/next-contract` 根据 `run.metadata.progress.completedAttempts` 每 2 关返回一次 `kind=EVENT` 合同。
     - `attempt.finish` 自动递增 `progress.completedAttempts`。
  3. 重复保护/稀有度配额：
     - `next-choice` 写入 `metadata.choiceDealHistory`（记录每次发牌的 cardIds）。
     - `generateChoice` 读取最近 2 次发牌，避免重复候选（未拥有时）。
     - 稀有度配额：R<=1、U<=2（未拥有时生效，升级不受限）。
     - 互斥组：已有 exclusiveGroup 的卡不会再发放同组新卡；后端选牌落库也强制校验互斥。
  4. 回撤近似改进：
     - `drawdownApprox` 使用 attempt 窗口内 TradeRecord（realizedPnl/fee/slippage/fundingFee）序列计算 peak-to-trough。
  5. 测试补齐：
     - 新增 `test:run-event-node` 覆盖“2 关后出现 EVENT 合同”。

---

## C - Check
- `npm run test:run-auto-explain` => PASS
- `npm run test:run-auto-score` => PASS
- `npm run test:run-event-node` => PASS
- `npm run test:run-ui-smoke` => PASS
- `npm run ci:quick` => PASS

---

## A - Act
- 有效做法：
  1. 用 `metadata.progress` 控制节奏，不引入新表结构，适合快速迭代。
  2. “发牌记录 + 候选校验 + 互斥组校验”放在后端，前端仅展示，降低刷牌与绕过风险。
- 风险与改进：
  1. EVENT 合同目前仍走同一 attempt 流程，后续可扩展为“无交易事件”与特殊奖励逻辑（Phase 6）。
  2. 稀有度/重复保护当前为启发式规则，后续可按 Run 长度与卡池规模动态调整。

