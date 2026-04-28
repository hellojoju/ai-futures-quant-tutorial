# 交接看板（实时）

> 这是“随时换人接手”的唯一入口页。每次工作结束必须更新本页。

**最后更新：** 2026-04-19
**当前阶段：** `Run Alpha Closeout`
**当前状态：** `Step 2~5 Done (卡牌接线/过程评分/复盘推荐/中层目标与门禁已打通；ci:run-alpha PASS)`

---

## 当前正在做什么

1. 已完成 Phase 0：Run/合同/构筑最小状态闭环入库（新增 `Run`/`ContractAttempt`/`RunCard`）。
2. 已完成 Phase 1：新增合同池 API：`GET /api/run/:runId/next-contract`（发牌记录 + 消费落库）。
3. 已完成 Phase 1：新增三选一选牌 API：`POST /api/run/:runId/next-choice`（发牌记录 + 选牌校验）。
4. 已完成 Phase 1：评分字段固定化（`scoreBreakdown` 规范化写入）。
5. 已完成 Phase 2：新增 Run UI（overlay）与入口（Header 按钮 `Run挑战`），支持短 Run（默认 4 关）与每关必出选牌。
6. 已完成 Phase 2：新增 UI smoke 测试 `npm run test:run-ui-smoke`，`npm run ci:quick` 回归通过。
7. 已完成 Phase 3：attempt.finish 自动采样 explain（trades/pnl/drawdownApprox/止损/强平）。
8. 已完成 Phase 3：选牌后端强制 Core 唯一 + Module/Tactic 容量上限，并新增 `test:run-auto-explain` 与 `ci:quick` 回归通过。
9. 已完成 Phase 4：合同目标驱动自动判定与算分（passed=null → 后端产出 passed/score/grade），Run 面板改为单按钮“自动结算”，并新增 `test:run-auto-score`。
10. 已完成 Phase 5：扩充合同/卡牌内容（B2为主），加入发牌重复保护/稀有度配额/互斥组校验，引入每2关事件节点（EVENT 合同），并改进 drawdownApprox（TradeRecord peak-to-trough），新增 `test:run-event-node`。
11. 已完成下一阶段产品收口方案：新增 `Run Alpha` 设计蓝图与 PDCA 任务单，明确后续不再扩系统面，而是优先打通“合同约束 -> 真实交易 -> 构筑生效 -> 可解释复盘 -> 局间推荐”的单局闭环。

---

## 当前不做什么

1. 暂不做完整多人体系改造（团队模型、权限系统、跨节点扩缩容后置）
2. 暂不继续扩主线任务和展示型系统，避免进一步分裂主循环
3. 暂不做卡牌/合同模板全量入库与后台（保持 JSON 源文件迭代，后续 seed 入库）

---

## 一键接手阅读顺序

1. `docs/process/2026-04-10-project-handover-guide.md`
2. `docs/process/HANDOVER_CHANGELOG.md`（先看 2026-04-18 最新条目）
3. `docs/design/2026-04-18-run-contract-build-b2b3.md`（Run+合同+构筑设计稿）
4. `docs/plans/2026-04-18-run-contract-build-b2b3-phase0-pdca.md`
5. `docs/reports/2026-04-18-run-contract-build-b2b3-phase0-validation-checklist.md`
6. `docs/plans/2026-04-18-run-contract-build-b2b3-phase1-pdca.md`
7. `docs/reports/2026-04-18-run-contract-build-b2b3-phase1-validation-checklist.md`
8. `docs/plans/2026-04-18-run-contract-build-b2b3-phase2-pdca.md`
9. `docs/reports/2026-04-18-run-contract-build-b2b3-phase2-validation-checklist.md`
10. `docs/plans/2026-04-18-run-contract-build-b2b3-phase3-pdca.md`
11. `docs/reports/2026-04-18-run-contract-build-b2b3-phase3-validation-checklist.md`
12. `docs/plans/2026-04-18-run-contract-build-b2b3-phase4-pdca.md`
13. `docs/reports/2026-04-18-run-contract-build-b2b3-phase4-validation-checklist.md`
14. `docs/plans/2026-04-18-run-contract-build-b2b3-phase5-pdca.md`
15. `docs/reports/2026-04-18-run-contract-build-b2b3-phase5-validation-checklist.md`
16. `docs/design/2026-04-18-run-alpha-blueprint.md`
17. `docs/plans/2026-04-18-run-alpha-pdca.md`
18. `docs/plans/2026-04-17-ci-gate-finalization-pdca.md`（基础门禁入口）

---

## 阶段状态

| 阶段 | 状态 | 负责人 | 入口文档 |
|------|------|--------|----------|
| Phase 0 | Done | Codex | `docs/plans/2026-04-10-phase0-unification-pdca.md` |
| Phase 1 | Done | Codex | `docs/plans/2026-04-10-phase1-implementation-playbook.md` |
| Phase 2 | Done | Codex | `docs/plans/2026-04-10-phase2-implementation-playbook.md` |
| Phase 3 | Done | Codex | `docs/plans/2026-04-10-phase3-implementation-playbook.md` |
| Phase 4 | Done | Codex | `docs/plans/2026-04-10-phase4-implementation-playbook.md` |
| Stabilization (2026-04-16) | Done | Codex | `docs/plans/2026-04-16-current-stability-handover-pdca.md` |
| Multi-user Prep Step 1 (2026-04-16) | Done | Codex | `docs/plans/2026-04-16-multi-user-prep-step1-pdca.md` |
| Multi-user Prep Step 2 (2026-04-16) | Done | SOLO | `docs/plans/2026-04-16-multi-user-prep-step2-pdca.md` |
| Multi-user Prep Step 3 (2026-04-16) | Done | SOLO | `docs/plans/2026-04-16-multi-user-prep-step3-pdca.md` |
| Multi-user Prep Step 4 (2026-04-16) | Done | SOLO | `docs/plans/2026-04-16-multi-user-prep-step4-pdca.md` |
| Multi-user Prep Step 5 (2026-04-17) | Done | SOLO | `docs/plans/2026-04-17-prisma-migration-alignment-pdca.md` |
| Multi-user Prep Step 6 (2026-04-17) | Done | SOLO | `docs/plans/2026-04-17-db-path-unification-pdca.md` |
| Multi-user Prep Step 7 (2026-04-17) | Done | SOLO | `docs/plans/2026-04-17-ci-gate-finalization-pdca.md` |
| Run Contract Build Phase 0 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase0-pdca.md` |
| Run Contract Build Phase 1 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase1-pdca.md` |
| Run Contract Build Phase 2 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase2-pdca.md` |
| Run Contract Build Phase 3 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase3-pdca.md` |
| Run Contract Build Phase 4 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase4-pdca.md` |
| Run Contract Build Phase 5 (2026-04-18) | Done | SOLO | `docs/plans/2026-04-18-run-contract-build-b2b3-phase5-pdca.md` |

---

## 最近一次交接摘要

- 已完成：
  1. 已将下一阶段产品目标正式收口为 `Run Alpha`，不再继续扩分裂的系统面。
  2. 新增设计文档：`docs/design/2026-04-18-run-alpha-blueprint.md`，明确产品重定义、范围边界、北极星指标、单局结构、工程收口策略与验收口径。
  3. 新增任务文档：`docs/plans/2026-04-18-run-alpha-pdca.md`，明确实施顺序、范围、风险、门禁和验证方案。
  4. 已明确下一阶段唯一主目标：打通“合同约束 -> 真实下单 -> 构筑效果 -> 过程评分 -> 复盘推荐”。
- 新增（本轮已落地）：
  1. 合同限制已接入真实交易下单路由：后端强校验 `maxLeverage/maxQuantity/allowedOrderTypes/requiredStopLoss/forbidAddPosition/forbidReverse`（按合同配置生效）。
  2. 非法交易尝试会写入 `ContractAttempt.runtimeSummary.violations[]`，作为后续过程评分/复盘入口。
  3. 交易终端新增止损/止盈输入；风控引擎支持持仓止损/止盈触发（写入 `STOP_LOSS/TAKE_PROFIT` 交易记录）。
  4. 已接线首批卡牌效果（基础版）：
     - `mod_position_limit`：禁止同方向加仓
     - `mod_trend_filter`：趋势方向限制开仓方向（硬限制）
     - `mod_volatility_guard`：波动过高锁杠杆（阈值触发后强制 maxLeverage=1）
     - `mod_breath`：连续亏损触发冷静期（冷静期内禁止开仓）
  5. 新增战术执行接口：`POST /api/run/:runId/tactic/execute`（需要拥有对应 TACTIC 卡，服务端原子化平仓并写入流水）
  6. 新增 Run Alpha Step 2 专项 E2E：`npm run test:run-card-effects`
  7. Step 3 已启动：过程评分改造（零交易 survive 不通过 + violations 扣分 + buildFit 动态化），并新增门禁 `npm run test:run-score-breakdown`
  8. Step 4 已启动：合同结算生成三句结论与推荐选牌（postmortem），Run 面板已展示，并新增门禁 `npm run test:run-postmortem`
  9. Step 5 已启动：当日目标与统计接口（`/api/run/daily-goals` / `/api/run/stats`），并新增门禁 `npm run test:run-daily-goals`
- 当前风险：
  1. 若继续沿旧路线扩合同、扩卡牌、扩主线，而不先接线 Run 与真实交易，项目复玩性会继续停留在中低水平。
  2. 当前交易任务与 Run 仍然是两套规则体系，Run Alpha 未实施前，产品体验仍有明显割裂。
- 下一步：
  1. 进入 `Run Alpha` Step 2：首批高价值卡牌接入真实交易/风控/评分（优先做“能不能下单/能不能反手/能不能加仓”这类强裁决效果）。
  2. 准备 `Run Alpha` Step 3：过程评分改造（把违规与构筑契合变成可解释评分主入口）。
- 入口文档：`docs/design/2026-04-18-run-alpha-blueprint.md`、`docs/plans/2026-04-18-run-alpha-pdca.md`

---

## 下一步执行命令（给接手同学）

```bash
cd /Users/jieson/Documents/ai-futures-quant-tutorial/game
npm install
npx prisma generate
npx prisma migrate status
npm run ci:quick
npm start
npm run test:run-contract
npm run test:run-contract-flow
npm run test:run-auto-explain
npm run test:run-auto-score
npm run test:run-event-node
npm run test:run-ui-smoke
node --check public/js/scenes/mentor-office-scene.js
node --check public/js/components/phone-dialog.js
node test/test-stabilization-e2e.js
npm run test:guest-upgrade
npm run test:guest-cleanup
npm run test:trading-idempotency
npm run test:concurrency:session
npm run test:concurrency:trading
npm run test:concurrency:quest
npm run test:concurrency:upgrade
npm run test:concurrency:cancel
npm run test:concurrency
npm run test:stabilization
```

> 若数据库已提前演进到新结构但未记录该迁移（历史环境常见），先执行：
>
> ```bash
> npx prisma migrate resolve --applied 20260417173000_align_runtime_schema
> ```

---

## 更新规则（强制）

每次结束工作必须更新：

1. 本页“最后更新”和“最近一次交接摘要”
2. 对应阶段任务单中的 `D/C/A`
3. `docs/process/HANDOVER_CHANGELOG.md`

未更新，不算完成。
