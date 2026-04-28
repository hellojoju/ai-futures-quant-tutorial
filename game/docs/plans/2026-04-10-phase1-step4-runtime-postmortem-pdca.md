# Phase 1 Step 4：quest runtime + PostmortemPanel（PDCA 任务单）

> 任务类型：主循环闭环建设 / 复盘系统接入  
> 对应主计划：`docs/plans/2026-04-10-project-master-plan-pdca.md` Phase 1  
> 对应实施手册：`docs/plans/2026-04-10-phase1-implementation-playbook.md` Step 4

**日期：** 2026-04-10  
**状态：** `Completed (P/D/C/A Closed)`

---

## P - Plan

### 1. 目标

让 `quest_3/quest_5` 在任务结束后可以给出“行为过程 + 风险后果 + 改进建议”的复盘反馈。

### 2. 本轮范围

1. `server/routes/quest.js`：新增 runtime 查询接口
2. `public/js/components/task-panel.js`：交易行为接入 `interact` 记录
3. 新增 `public/js/components/postmortem-panel.js`：任务后复盘面板
4. `public/game.html`：挂载新组件

### 3. 非目标

1. 不做完整复盘评分引擎重构
2. 不做多任务统一复盘模板（先覆盖 quest_3/quest_5）
3. 不做 NPC 社交链路联动

### 4. 设计约束

1. 不影响现有任务提交与奖励流程
2. 复盘面板失败时可降级回原有任务完成弹窗
3. 优先复用现有 runtime/pitfall 数据，不新增复杂存储结构

---

## D - Do（执行记录）

### D1

- 时间：2026-04-10 10:10 - 10:20
- 改动文件：
  - `server/routes/quest.js`
  - `public/js/components/task-panel.js`
  - `public/js/components/postmortem-panel.js`（新增）
  - `public/game.html`
- 完成内容：
  - 新增 `GET /api/quest/:questId/runtime`，用于复盘读取任务运行时数据。
  - `task-panel` 交易任务增加 `interact` 写入：
    - `open_position`
    - `trade_validation`
  - `task-panel` 在 `quest_3/quest_5` 提交后新增 postmortem 流程：
    - 拉取 runtime
    - 弹出复盘面板
    - 关闭后回到原任务完成弹窗
  - 新增 `postmortem-panel` 组件，展示行为轨迹、风险后果和改进建议。
- 偏差：
  - 自动化验证中 `completeTask` 会等待复盘面板关闭，导致脚本阻塞。
- 处理方式：
  - 调整自动化脚本流程：先断言面板出现，再点击“继续”，再等待任务弹窗。

---

## C - Check（验证）

### 1. 功能验证

1. 交易任务交互后可写入 `quest/:id/interact`
2. `GET /api/quest/:id/runtime` 可返回本次运行时信息
3. quest_3/quest_5 提交后弹出 `PostmortemPanel`
4. 复盘面板展示过程行为、风险反馈、改进建议

### 2. 回归验证

1. 其他任务类型提交流程不回归
2. 任务奖励与状态刷新不回归

### 3. 验收标准（DoD）

1. Step 4 关键路径可用
2. 无阻塞级回归
3. 文档与交接看板更新完成

### 4. 验证记录（2026-04-10 10:20）

1. 语法验证：
   - `node --check server/routes/quest.js`
   - `node --check public/js/components/task-panel.js`
   - `node --check public/js/components/postmortem-panel.js`
   - 结果：Pass
2. API 链路验证（quest_3）：
   - `start -> interact -> runtime -> submit -> runtime` 全部 200
   - runtime 里 `interactions` 数量 > 0
   - 结果：Pass
3. API 链路验证（quest_5）：
   - 解锁后 `start -> interact -> runtime -> submit` 全部 200
   - `pitfallFeedback` 返回正常
   - 结果：Pass
4. 前端集成验证（Playwright）：
   - `TaskPanel.completeTask` 触发 postmortem 面板成功
   - 关闭 postmortem 后任务完成对话正常弹出
   - 结果：Pass
5. 回归验证：
   - 资料室与工位核心入口功能保持可用
   - 结果：Pass

---

## A - Act（复盘）

> 验证后填写。

1. 成功点：
   - quest_3/quest_5 已具备“执行后可复盘”的闭环能力，主循环完整度提升明显。
2. 风险遗留：
   - postmortem 建议目前是规则生成，尚未使用更细粒度评分模型。
3. 下一步建议：
   - 进入 Step 5（阶段回归与验证收口），补齐验证脚本和体验验证记录。
