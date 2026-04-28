---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 0 数据与脚手架 (PDCA)"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 0 数据与脚手架 (PDCA)

## P - Plan

### 1) 背景
当前版本已具备交易、风控、任务、复盘等基础系统，并且项目已使用 SQLite + Prisma 存储“玩家状态类数据”。为了把玩法升级为“可重复刷的交易挑战（Run/合同）+ 构筑（Core/Module/Tactic）”，需要先把**可复刷玩法的状态闭环**落到数据库，并建立“静态内容定义（卡牌/合同模板）可版本化迭代”的内容管线。

设计稿入口：
- [2026-04-18-run-contract-build-b2b3.md](../design/2026-04-18-run-contract-build-b2b3.md)

### 2) 本轮目标
1. 明确并落地“最稳路线”的数据分层：**DB 存状态**、**JSON 存内容定义**（并预留后续 seed 入库的路径）。
2. 在 Prisma Schema 中新增 Run/合同/构筑相关的最小数据模型（不改既有交易模型）。
3. 新增最小可用的服务端数据读写骨架（API + 落库），使后续玩法实现可以在此基础上迭代。
4. 建立最小验证脚本/清单，保证本轮改动不破坏现有主链路与并发门禁。

### 3) 非目标（明确不做）
1. 不在本轮实现完整的“合同生成/刷关流程 UI”。
2. 不在本轮重做任务系统（quests 主链路保持可用）。
3. 不在本轮把卡牌/合同模板从 JSON 全量迁移到 DB（只做结构与管线预留）。
4. 不在本轮引入多人/赛季/排行榜重算等扩展机制。

### 4) 方案选择：JSON vs DB（最稳路线）

#### 4.1 原则
- **会变化、和玩家绑定、要审计/回放**：进 DB（Run、合同尝试、构筑、评分拆分、关键事件、统计）。
- **静态定义、迭代频繁、需要 code review 与版本追踪**：先用 JSON（卡牌定义、合同模板、段位解锁曲线）。
- **进入平衡/运营期**：保留 JSON 作为“源文件”，通过 seed 脚本导入 DB（运行时从 DB 读取）。

#### 4.2 本轮落地边界
- DB：新增 Run 相关状态表 + 最小索引 + 与 User 关联。
- JSON：新增 `data/cards.json`、`data/contracts.json`（或同级目录）作为内容源（只放少量样例，用于后续联调）。
- Seed：本轮只搭骨架与约定，不强制上线后台与热更新。

### 5) 数据模型草案（Prisma）

#### 5.1 新增概念
- Run：一次“市场日”Run（开始/结束、种子、难度段位、最终得分等）
- ContractAttempt：一次合同挑战记录（模板 id、参数、是否通过、评分拆分）
- RunCard：本 Run 拥有的构筑卡（Core/Module/Tactic、等级、获得来源、是否已消耗）
- ScoreBreakdown：评分拆分（达标/风控/执行/构筑契合等）

#### 5.2 与现有系统的关系
- 与交易系统（Order/Position/TradeRecord）弱耦合：ContractAttempt 可记录“关联订单/关联持仓 id 列表（Json）”，但不强绑定外键，避免爆炸式复杂度。
- 与 quest 主链路并行：本轮不替换 quest，只增加新玩法的独立数据链路。

### 6) API 骨架（仅规划，不扩范围）
新增路由建议挂在 `/api/run`（或 `/api/challenge`），本轮优先实现：
- `POST /api/run/start`：创建 Run（可带 seed/难度）
- `POST /api/run/:runId/contract/:templateId/start`：创建 ContractAttempt（可带参数快照）
- `POST /api/run/:runId/contract/:attemptId/finish`：写入通过/失败、评分拆分、关键事件摘要
- `POST /api/run/:runId/choice`：写入三选一选牌结果（RunCard）
- `POST /api/run/:runId/finish`：结束 Run、写入总评
- `GET /api/run/history`：列表（用于后续 UI）

鉴权策略：
- 延用 session（游客亦可），与现有 requireAuth 规则保持一致（必要时允许游客 run，后续注册转正保留）。

### 7) 实施步骤（按顺序）
1. 设计确认：冻结 Phase 0 的字段与边界（本计划即冻结点）。
2. Prisma：新增 Run/ContractAttempt/RunCard/ScoreBreakdown（或用 Json 合并 ScoreBreakdown）模型与索引。
3. 迁移：生成 migration，确保 migrate status/migrate diff 通过。
4. 后端：新增 `/api/run` 路由文件 + service 层（只做 DB 写入与读取，不做复杂逻辑）。
5. 内容源：增加 `data/cards.json`、`data/contracts.json` 的最小样例与读取函数（server/utils）。
6. 最小测试：
   - 单元/脚本：创建 run → 创建 attempt → finish attempt → choice card → finish run 的 API 流程
   - 回归：`npm run ci:quick` + 既有 stabilization/concurrency 门禁不退化
7. 文档同步：更新 HANDOVER_BOARD、CHANGELOG，写本轮 Check/Act。

### 8) 风险与回滚
- 风险：Prisma migration 与现有环境分叉（仓库历史已出现过）。
  - 缓解：严格走 `migrate dev` 生成迁移；跑 `migrate status/diff`；保留 `data/game.db` 备份策略沿用现有流程。
- 风险：新增表影响 SQLite 并发写入（锁竞争）。
  - 缓解：保持写入粒度小（一次 API 写入一次 transaction）；必要时使用 JSON 字段聚合减少表写。
- 回滚：保留本轮迁移前的 `data/game.db` 备份；迁移回滚按 Prisma migration 机制处理（优先恢复备份库用于本地验证）。

### 9) 验证方案与验收标准（Definition of Done）
验收清单见：
- `docs/reports/2026-04-18-run-contract-build-b2b3-phase0-validation-checklist.md`

完成定义（本轮必须同时满足）：
1. Prisma 迁移与生成正常：`npx prisma generate`、`npx prisma migrate status` 通过。
2. 新增 Run API 流程可跑通（最小链路脚本或测试用例通过）。
3. 现有门禁不退化：`npm run ci:quick`、核心 E2E/并发门禁按清单通过。
4. 文档闭环：本 PDCA 文档补齐 D/C/A，更新交接看板与变更日志。

---

## D - Do
- 已完成：
  1. Prisma：
     - 扩展 [schema.prisma](../../prisma/schema.prisma)：新增 `Run` / `ContractAttempt` / `RunCard`，并在 `User` 侧补齐关系字段。
     - 新增迁移：`prisma/migrations/20260418003520_add_run_contract_build_phase0`。
     - 运行库备份：`data/game.db.bak-20260418-runphase0`。
  2. 后端 API：
     - 新增 `/api/run` 路由：[run.js](../../server/routes/run.js)。
     - 挂载路由入口：[server/index.js](../../server/index.js)。
  3. 内容源（JSON）与读取骨架：
     - `data/cards.json`、`data/contracts.json`
     - [run-content.js](../../server/utils/run-content.js)
  4. 最小链路测试脚本：
     - [test-run-contract-api-e2e.js](../../test/test-run-contract-api-e2e.js)
     - `package.json` 新增 `test:run-contract` 脚本入口。
  5. 迁移执行说明：
     - 初次 `migrate dev` 遇到 `database is locked`（本机 3001 服务占用 SQLite），已停止占用进程后改用 `migrate deploy` 正常应用迁移。

---

## C - Check
- Prisma：
  - `npx prisma migrate deploy`（运行库）=> PASS
  - `npx prisma generate` => PASS
- Run/合同/构筑最小链路：
  - `npm run test:run-contract`（需启动服务）=> PASS
- 兼容与回归：
  - `npm run ci:quick` => PASS（包含迁移 deploy + 并发门禁）
- 结论：
  - “DB 存状态 + JSON 存内容定义”的最小闭环可用，后续可在不破坏 quest 主链路的前提下继续扩展 Run 玩法。

---

## A - Act
- 有效做法（纳入标准）：
  1. 涉及 SQLite 写迁移前先确认 3001 服务未占用运行库，避免 `database is locked`。
  2. 内容定义先落 JSON，运行态与审计态落 DB，避免早期过度上 DB 导致迭代成本上升。
- 风险与改进：
  1. `data/game.db.bak-20260418-runphase0` 属短期回滚点，需按观察期策略归档/清理。
- 下一轮建议（Phase 1）：
  1. 在 `/api/run` 基础上加入“合同池与三选一逻辑”的纯后端实现（不做 UI），并把评分拆分字段固定化。
  2. 将 `test:run-contract` 纳入 `ci:quick` 或 nightly gate（按门禁层级决定）。
