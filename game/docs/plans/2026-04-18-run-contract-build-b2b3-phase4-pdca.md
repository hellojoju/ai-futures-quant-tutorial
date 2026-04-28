---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 4 合同目标驱动自动算分/判定 + UI 自动结算 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 4 合同目标驱动自动算分/判定 + UI 自动结算 (PDCA)

## P - Plan

### 1) 背景
Phase 3 已实现 attempt 的交易行为采样与 explain 自动补齐，并把构筑约束在后端强制。但 attempt 的“通过/失败 + 分数/评级”仍主要依赖前端传入或固定值，无法真正体现合同目标与风控后果。

### 2) 本轮目标
1. 合同目标驱动的自动判定与算分：
   - 当 `passed` 未指定（null/undefined）时，后端根据合同 objective 与 explain 自动判定通过/失败。
   - 当 `score/grade` 未指定时，后端自动产出分数与评级（并写入 scoreBreakdown）。
2. UI 一键自动结算：
   - Run 面板仅保留一个“自动结算”按钮，后端决定通过/失败与分数。
3. 新增最小门禁：
   - 新增 `test:run-auto-score`：passed=null 的情况下 attempt.finish 返回 boolean passed 且 score/grade 有效。
4. 稳定性回归：
   - `ci:quick` 门禁稳定通过。

### 3) 非目标
1. 不做复杂的多维调参系统与平衡（Phase 4 先给出可解释的默认公式）。
2. 不做“精确最大回撤”算法（仍用 drawdownApprox/交易信号）。

---

## D - Do
- 已完成：
  1. 后端算分器：
     - 新增 `computeAttemptResult`：[run-engine.js](../../server/services/run-engine.js)
     - 依据合同 objective（survive/pnl + maxDrawdown/targetPnl）与 explain（pnl/drawdownApprox/trades/hadStopLoss/liquidated）产出：
       - `passed`、`score`、`grade`、`scoreBreakdown` 四分项
  2. attempt.finish 行为升级：
     - 当请求未指定 `passed` 时，后端使用算分器决定 `passed/score/grade`（仍支持显式传入覆盖）。
     - 位置：[run.js](../../server/routes/run.js)
  3. Run 面板 UI：
     - 将 “通过/失败结算” 改为单按钮 “自动结算”，请求体传 `passed: null`。
     - 位置：[run-panel.js](../../public/js/components/run-panel.js)
  4. 自动化验证：
     - 新增 [test-run-auto-score-e2e.js](../../test/test-run-auto-score-e2e.js)
     - `package.json` 新增 `test:run-auto-score`
  5. 门禁稳定性修复：
     - 并发门禁初始化页改为访问 `/api/health` 并带重试，降低 domcontentloaded 超时概率。
     - `ci-quick` 启动服务改为 `node server/index.js`，避免 npm 子进程残留占端口。

---

## C - Check
- 自动化验证：
  - `npm run test:run-auto-explain` => PASS
  - `npm run test:run-auto-score` => PASS
  - `npm run test:run-ui-smoke` => PASS
- 回归门禁：
  - `npm run ci:quick` => PASS

---

## A - Act
- 有效做法（纳入标准）：
  1. “passed=null 表示让后端判定”的协议能保证 UI 与后端解耦，便于后续调参只改服务端。
  2. 算分器先做可解释的默认公式，后续扩合同类型时再逐步加规则，不在 UI 层做分数逻辑。
- 风险与改进：
  1. 当前算分为启发式规则，Phase 5 需要引入更严格的合同模板参数（比如最小止损覆盖率、最大持仓时间等）。
  2. drawdownApprox 仍是近似值，若要做严谨风控，需要权益曲线或资金快照序列。
- 下一轮建议（Phase 5）：
  1. 扩充合同/卡牌数量与重复保护（提升刷感与构筑多样性）。
  2. 引入“合同事件/节点关”与战术消耗规则，让 B3 体验更丰满。

