# Phase 1 Step 2：工位接入 marketDay 卡片（PDCA 任务单）

> 任务类型：前端玩法接入 / 场景信息层建设  
> 对应主计划：`docs/plans/2026-04-10-project-master-plan-pdca.md` Phase 1  
> 对应实施手册：`docs/plans/2026-04-10-phase1-implementation-playbook.md` Step 2

**日期：** 2026-04-10  
**状态：** `Completed (P/D/C/A Closed)`

---

## P - Plan

### 1. 目标

在工位场景直接展示“今日机会 + 中层目标”，让玩家进入场景即可获得当局决策线索。

### 2. 本轮范围

1. `public/js/scenes/desk-scene.js`
2. `public/js/api.js`（新增 `getMarketDay` API 封装）
3. `public/css/scenes.css`（新增工位 marketDay 卡片样式）

### 3. 非目标

1. 不改任务流程与任务面板主逻辑
2. 不改资料室查询功能（Step 3）
3. 不改 postmortem 复盘（Step 4）

### 4. 设计约束

1. 不破坏现有工位交互热区（电脑/手机/咖啡/任务板）
2. 支持移动端（窄屏时卡片缩小并允许纵向滚动）
3. API 失败时有降级提示，不阻断场景渲染

---

## D - Do（执行记录）

> 执行中实时回填。

### D1

- 时间：2026-04-10 09:45 - 09:49
- 改动文件：
  - `public/js/api.js`
  - `public/js/scenes/desk-scene.js`
  - `public/css/scenes.css`
- 完成内容：
  - `GameAPI` 新增 `getMarketDay()` 封装。
  - 工位场景新增 marketDay 挂件渲染：展示“今日机会（前 2 条）+ 中层目标（最多前 2 条）”。
  - 新增“查看全量情报 / 刷新”操作。
  - 新增场景离开清理逻辑，避免切场景后挂件重复叠加。
  - 新增详情面板：可查看当日主题、全部机会、风险提示、消息流、中层目标。
- 偏差：
  - 自动化点击验证受新手奖励弹窗遮挡，导致直接点击按钮失败。
- 处理方式：
  - 回归脚本改为 DOM click（逻辑验证）+ 场景切换复验，确认功能正常。

---

## C - Check（验证）

### 1. 功能验证

1. 进入工位后显示“今日机会”卡片
2. 进入工位后显示“中层目标”卡片
3. 卡片内容来自 `/api/market/day`
4. 切换场景再返回工位，卡片可正常刷新且不重复叠加

### 2. 兼容验证

1. 保持任务看板可打开
2. 保持手机对话可打开
3. 场景切换门可用

### 3. 验收标准（DoD）

1. Step 2 输出项全部可见
2. 无阻塞级 UI 回归
3. 文档与看板完成同步更新

### 4. 验证记录（2026-04-10 09:50）

1. 语法验证：
   - `node --check public/js/api.js`
   - `node --check public/js/scenes/desk-scene.js`
   - 结果：Pass
2. API 验证：
   - 登录后 `GET /api/market/day` 返回 200，含 opportunities/midGoals
   - 结果：Pass
3. 前端自动化验证（Playwright）：
   - 工位存在 `.desk-marketday-widget`
   - `.desk-marketday-item` 至少 1 条，`.desk-marketday-goal` 至少 1 条
   - 场景切换 `desk -> library -> desk` 后挂件数量仍为 1（不重复）
   - 详情面板可打开，`detailSections = 4`
   - 结果：Pass
4. 兼容验证：
   - 未改动任务看板/手机对话/场景切换门主逻辑，自动化场景切换可用
   - 结果：Pass

---

## A - Act（复盘）

> 验证后填写。

1. 成功点：
   - 在不重构场景框架的前提下完成工位信息层接入，玩家进入工位即可看到当日机会与目标。
2. 风险遗留：
   - 挂件默认展示前 2 条，更多筛选/排序策略尚未引入。
3. 下一步建议：
   - 进入 Step 3（资料室信息入口），补齐“查资料 -> 决策”的可玩链路。
