# Phase 1 Step 1：marketDay 生成接口（PDCA 任务单）

> 任务类型：玩法主循环建设 / 后端能力落地  
> 对应主计划：`docs/plans/2026-04-10-project-master-plan-pdca.md` Phase 1  
> 对应实施手册：`docs/plans/2026-04-10-phase1-implementation-playbook.md` Step 1

**日期：** 2026-04-10  
**状态：** `Completed (P/D/C/A Closed)`

---

## P - Plan

### 1. 目标

新增 `marketDay` 最小可用接口，为“观察 -> 决策 -> 执行 -> 复盘”循环提供每日上下文输入。

### 2. 本轮范围

1. 新增服务：`server/services/market-day.js`
2. 新增路由：`server/routes/market.js`
3. 接入 `server/index.js`：`/api/market/day`
4. 与 session 用户绑定日上下文（同一用户当日固定，不重复随机）

### 3. 非目标

1. 不做前端工位展示（Phase 1 Step 2）
2. 不做资料室查询（Phase 1 Step 3）
3. 不做 postmortem 面板（Phase 1 Step 4）
4. 不做复杂行情仿真或回测

### 4. 接口定义（本轮）

`GET /api/market/day`

返回结构：

1. `dateKey`：`YYYY-MM-DD`
2. `theme`：当日市场主题
3. `opportunities`：2-4 条机会（含 code/direction/reason/confidence）
4. `risks`：1-2 条风险提示
5. `briefings`：消息流（2-5 条，含来源和倾向）
6. `midGoals`：中层目标（1-3 条）

### 5. 约束

1. 必须使用 `req.session.userId` 鉴权
2. 同一用户同一天返回稳定结果（可用 userId+dateKey 伪随机种子）
3. 返回字段保持可前端直连
4. 保持实现简洁，先可用再扩展

---

## D - Do（执行记录）

> 执行中实时回填。

### D1 新增 marketDay 生成服务

- 时间：2026-04-10 09:39 - 09:41
- 改动文件：
  - `server/services/market-day.js`（新增）
- 完成内容：
  - 建立主题/机会/风险/简报/中层目标池。
  - 引入基于 `userId + dateKey` 的伪随机种子，保证同用户同日稳定。
  - 生成结构：`dateKey/theme/opportunities/risks/briefings/midGoals/seedVersion`。
- 偏差：
  - 与原手册“新增 market 路由文件”不同，项目已有 `server/routes/market.js`。
- 处理方式：
  - 采用增量改造：在现有 market 路由新增 `/day` 子接口，避免重复路由文件。

### D2 接口接入与鉴权

- 时间：2026-04-10 09:41 - 09:42
- 改动文件：
  - `server/routes/market.js`
- 完成内容：
  - 新增 `GET /api/market/day`。
  - 使用 `req.session.userId` 鉴权，未登录 401。
  - 查询 `User.position` 作为上下文，生成当日 marketDay 返回。
- 偏差：
  - 无。
- 处理方式：
  - 无。

---

## C - Check（验证）

### 1. 功能验证

1. 未登录访问 `GET /api/market/day` 返回 401
2. 登录后返回 `success: true` 与完整字段
3. 同一会话多次请求，`dateKey/theme/opportunities` 稳定一致
4. 不同用户请求，结果存在差异

### 2. 回归验证

1. `GET /api/user` 正常
2. `GET /api/quest` 正常
3. `POST /api/trading/buy` 基础路径不回归

### 3. 验收标准（DoD）

1. `marketDay` 接口可用且稳定
2. 鉴权与数据结构符合约定
3. 不引入 Phase 0 回归

### 4. 验证记录（2026-04-10 09:43）

1. 未登录访问：
   - `GET /api/market/day` -> 401，错误信息 `请先登录`（Pass）
2. 登录后字段完整：
   - 返回 `dateKey/theme/opportunities/risks/briefings/midGoals`（Pass）
3. 同用户同日稳定：
   - 连续两次请求 signature 一致（Pass）
4. 不同用户有差异：
   - 两个会话用户 signature 不一致（Pass）
5. 回归检查：
   - `GET /api/user` 200（Pass）
   - `GET /api/quest` 200（Pass）
   - `POST /api/trading/buy` 200（Pass）

---

## A - Act（复盘）

> 验证后填写。

1. 成功点：
   - 在不改数据库 schema 的前提下交付稳定可用的 marketDay 接口。
   - 输出结构可直接供工位场景消费，减少 Step 2 接入成本。
2. 风险遗留：
   - 目前是“静态池 + 伪随机”，尚未联动真实行情与用户行为历史。
3. 下一步建议：
   - 进入 Phase 1 Step 2：工位接入“今日机会 + 中层目标”卡片。
