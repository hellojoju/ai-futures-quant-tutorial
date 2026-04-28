# Phase 0：状态源统一（PDCA 任务单）

> 任务类型：架构收口 / 技术债治理 / 游戏性重构前置  
> 对应路线图：`docs/plans/2026-04-10-gameplay-rework-roadmap.md` 的 `Phase 0`

**日期：** 2026-04-10  
**状态：** `Completed (P/D/C/A Closed)`

---

## P - Plan

### 1. 背景

当前项目存在“双轨状态源”问题：

1. `quest` 与用户主状态走 Prisma + Session。
2. `trading`、`strategies` 仍走 `data/users/*.json` + `x-user-id`。

这会导致：

- 成长数据割裂
- 交易后果无法稳定进入主循环
- 后续 marketDay / postmortem / NPC 系统难落地

### 2. 本轮目标

将核心玩法状态收口到 Prisma + Session，建立统一状态源。

### 3. 非目标

本轮不做以下内容：

1. 不做 marketDay 功能开发
2. 不做 NPC 群聊新 UI
3. 不做主线关卡内容重写
4. 不做大规模前端视觉改造

### 4. 范围

#### 后端

- `server/routes/trading.js`
- `server/routes/strategies.js`
- `server/routes/user.js`
- `server/routes/quest.js`（运行时一致性修复）
- `prisma/schema.prisma`（若需扩展字段）

#### 前端（最小适配）

- `public/js/api.js`（若接口协议变更）
- `public/js/state.js`（若用户聚合字段结构调整）

### 5. 设计约束

1. API 路由路径尽量不变，优先内部实现替换。
2. 前端改动遵循最小侵入原则。
3. 保留当前任务流程可用性。
4. 所有写入均以 session user 为准，不再依赖 `x-user-id`。

### 6. 实施步骤

#### Step 1：交易路由收口

目标：

- `trading.js` 改为 Prisma 读写
- 认证改为 `req.session.userId`
- 买卖结果写入 `User` 与 `Trade`

输出：

- 可用的 `positions/buy/sell/price(s)` 接口

#### Step 2：策略路由收口

目标：

- `strategies.js` 改为 Prisma `Strategy` CRUD
- 去除 JSON 文件依赖

输出：

- 策略模板接口保留
- 策略列表/新增/更新/删除可用

#### Step 3：用户聚合接口增强

目标：

- `user.js` 返回真实聚合数据：
  - 任务完成信息
  - 交易记录摘要
  - 策略数量与基础统计

输出：

- 前端刷新后可看到实际成长变化

#### Step 4：quest 运行时一致性修复

目标：

- 避免 `interact` 重抽坑位
- 修复踩坑记录回写链路
- 统一任务进行态数据来源

输出：

- 同一任务生命周期内运行时一致

#### Step 5：回归与兼容修复

目标：

- 修复前端调用与数据结构兼容问题
- 保证现有任务流程仍能走通

---

## D - Do（执行记录）

### D1 交易路由收口（Prisma + Session）

- 时间：2026-04-10 09:22 - 09:29
- 改动文件：
  - `server/routes/trading.js`
- 完成内容：
  - 删除 JSON 文件读写依赖，改用 Prisma。
  - 鉴权改为 `req.session.userId`，未登录返回 401。
  - 买入逻辑：校验参数、校验余额、更新 `User.money`、写入 `Trade(open)`。
  - 卖出逻辑：按 FIFO 关闭持仓、计算 `realizedPnl`、更新 `User.money`、写入 `Trade(sell/closed)`。
  - 持仓接口按 open trade 聚合返回。
- 偏差：
  - 原计划验证样例用 `quest_3`，实际测试发现对新会话用户是“未解锁”。
- 处理方式：
  - 调整验证样例为 `quest_1`，保证回归可重复执行。

### D2 策略路由收口（Prisma + Session）

- 时间：2026-04-10 09:29 - 09:32
- 改动文件：
  - `server/routes/strategies.js`
- 完成内容：
  - 删除 JSON 读写依赖。
  - `/templates` 保持不变。
  - `GET/POST/PUT/DELETE` 全部改为 Prisma `Strategy`，并用会话用户做归属校验。
- 偏差：
  - 无。
- 处理方式：
  - 无。

### D3 用户聚合接口真实化

- 时间：2026-04-10 09:32 - 09:35
- 改动文件：
  - `server/routes/user.js`
- 完成内容：
  - 新增 `getAggregatedUserData` 聚合 `User + UserProgress + Trade + Strategy + UserSkill + Achievement`。
  - `/api/user`、`PUT /api/user`、`PATCH /api/user/path`、`/record`、`/bankruptcy` 返回统一聚合结构。
  - 保留前端兼容字段结构，避免 UI 回归。
- 偏差：
  - bankrupcty 次数暂未单独持久化统计（当前返回 0）。
- 处理方式：
  - 记录到 Phase 1 技术债清单，后续补 `bankruptcyCount` 字段或事件表。

### D4 quest 运行时一致性修复

- 时间：2026-04-10 09:35 - 09:37
- 改动文件：
  - `server/routes/quest.js`
- 完成内容：
  - `start`：存在进行中 runtime 时复用，避免重复重抽坑位。
  - `interact`：仅使用 runtime 的 `activePitfalls`，并记录 `interactions/pitfallOutcomes/loggedPitfalls`。
  - `interact`：回写 `User.pitfallHistory`，确保踩坑历史真实可追踪。
  - `submit`：优先读取 runtime 内 pitfall/event 进行后果评估。
- 偏差：
  - `submit` 对 `pitfallHistory` 仍有补写路径，和 `interact` 存在部分重叠。
- 处理方式：
  - 已保留兼容逻辑，避免历史数据断裂；后续 Phase 1 统一成单一写入策略。

### D5 回归验证与兼容修正

- 时间：2026-04-10 09:37 - 09:38
- 改动文件：
  - 无新增代码文件，仅执行验证。
- 完成内容：
  - 路由语法检查通过。
  - API 核心与异常场景验证通过（见 Check 章节）。
- 偏差：
  - 无。
- 处理方式：
  - 无。

---

## C - Check（验证方案与记录）

### 1. 验证范围

#### 接口验证

1. `POST /api/trading/buy`
2. `POST /api/trading/sell`
3. `GET /api/trading/positions`
4. `GET /api/strategies`
5. `POST /api/strategies`
6. `PUT /api/strategies/:id`
7. `DELETE /api/strategies/:id`
8. `GET /api/user`
9. `POST /api/quest/:questId/start`
10. `POST /api/quest/:questId/interact`

#### 数据一致性验证

1. 下单后 `User.money` 变化正确
2. 卖出后 `Trade.pnl` 与资金变化一致
3. 刷新后用户状态与交易记录一致
4. 策略 CRUD 与数据库一致
5. 任务互动后 `pitfallHistory` 实际更新

#### 回归验证

1. 任务看板可加载
2. 任务可开始与提交
3. 交易面板可正常操作
4. 策略页可正常保存和读取

### 2. 验收标准（DoD）

本轮完成必须同时满足：

1. 交易和策略不再依赖 JSON 用户文件
2. 前端不再依赖 `x-user-id` 才能跑主流程
3. 用户数据刷新后能看到真实交易/策略变化
4. quest 交互链路的坑位记录一致且可追踪
5. 无阻塞级回归问题

### 3. 验证记录

| 项 | 结果 | 说明 |
|----|------|------|
| Trading Buy | Pass | `POST /api/trading/buy` 返回成功并扣减余额 |
| Trading Sell | Pass | `POST /api/trading/sell` 返回 `profit` 且余额增加 |
| Trading Positions | Pass | `GET /api/trading/positions` 返回聚合持仓 |
| Strategies CRUD | Pass | 创建/查询/更新/删除链路全部通过 |
| User Aggregate | Pass | `GET /api/user` 返回真实 trades/tasks/strategyCount |
| Quest Interact | Pass | 同一任务两次 interact 返回相同 pitfall 集合 |
| Regression UI | Pass* | 后端接口回归通过；UI 手工回归待下一轮补录截图 |

补充验证（异常路径）：

1. 未登录访问 `GET /api/trading/positions`：401（Pass）
2. 资金不足买入：400 + `资金不足`（Pass）
3. 删除不存在策略：404 + `策略不存在`（Pass）
4. 未解锁任务开始：400 + `任务未解锁`（Pass）

---

## A - Act（复盘与改进）

> 本节在 C 完成后填写。

### 1. 本轮结论

- 成功点：
  - 完成状态源统一，移除交易/策略 JSON 用户文件依赖。
  - 会话鉴权成为主流程唯一入口，`x-user-id` 不再是运行前提。
  - 任务运行时一致性显著提升，坑位记录可稳定复现。
- 失败点：
  - 暂未补充自动化测试脚本到 `test/`，当前以手工 API smoke 为主。
- 风险遗留：
  - `submit` 与 `interact` 对 pitfall 历史的职责边界仍可进一步收敛。
  - UI 层尚未形成自动化回归（仅人工确认路径）。

### 2. 改进动作

1. 需要固化的编码规范：
   - 新增后端路由必须优先走 `req.session.userId`，禁止新增 header 用户透传方案。
2. 需要补充的自动化测试：
   - 增加 `trading/strategies/user/quest` 的 API 集成测试脚本（cookie 会话模式）。
3. 需要更新的设计文档：
   - 在 Phase 1 文档中补齐 runtime 单一写入原则与 `marketDay` 接口契约。

### 3. 下一轮建议（Phase 1 入口）

当本轮验收通过后，进入下轮：

1. 新增 `marketDay` 生成器
2. 工位接入“今日机会 + 中层目标”
3. `quest_3 / quest_5` 接入运行时复盘面板

---

## 附录：风险与回滚

### 风险 1：前端依赖旧数据结构导致页面异常

应对：

- 保持接口字段兼容
- 分步替换

回滚：

- 回退对应路由改动，恢复旧字段映射

### 风险 2：交易资金计算与旧逻辑不一致

应对：

- 增加交易计算核对日志
- 对买卖路径做手工用例验证

回滚：

- 暂时仅切换认证，不切换记账逻辑

### 风险 3：quest 运行时修复影响现有任务可用

应对：

- 先做最小修复，不重构整套任务引擎
- 逐任务验证 `quest_3 / quest_5`

回滚：

- 仅回退 `interact` 新逻辑，保留其余变更
