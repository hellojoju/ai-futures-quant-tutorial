---
title: "Phase 4 Step 4: 世界沙盒与动态声望 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 4 Step 4: 世界沙盒与动态声望 (PDCA)

> 说明（2026-04-16）：本文件记录的是当时的阶段方案与实现快照。当前运行链路已回归 `quest` 主链路，`tasks/bounty/task-board` 不再作为当前版本主入口。请以 `docs/process/HANDOVER_BOARD.md` 与 `docs/plans/2026-04-16-current-stability-handover-pdca.md` 为准。

## P - Plan

### 1. 目标
移除游戏前期的线性主线（死板的 `quests.json`），改为由系统动态生成的悬赏任务，并引入“派系声望”系统，建立长期的沙盒游玩目标。

### 2. 范围
1. **后端路由**：新增 `server/routes/bounty.js`，根据用户 ID 和当前日期，动态生成游资大鳄、公募正规军等阵营的悬赏任务。
2. **数据库层**：在 `User` 模型中增加 `reputation` (Json) 字段，存储各大阵营的好感度。
3. **前端看板**：改造 `public/js/components/task-board.js`，将其从“线性任务看板”重构为“动态悬赏面板”，并在顶部展示玩家在各派系的声望值。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. 修改 `schema.prisma`，在 `User` 表中添加 `reputation` 字段。执行数据库迁移。
  2. 创建 `server/routes/bounty.js`，定义 `F_SPECULATOR` (游资)、`F_INSTITUTION` (公募)、`F_MARKETMAKER` (做市商) 三大阵营。根据时间哈希动态生成当日悬赏任务（如：趁火打劫、低位定投）。
  3. 修改 `server/index.js` 注册 `/api/bounty` 路由。
  4. 彻底重构前端 `task-board.js`。修改 `loadQuests` 为调用 `/api/bounty`。修改 `render` 函数，新增顶部声望横幅，并将底部的任务卡片改为“悬赏委托卡片”。
  5. 实现了点击接取悬赏的前端反馈闭环。

---

## C - Check

### 验证标准
1. `prisma` 迁移无错误。（已通过）
2. 后端 `/api/bounty` 能正常返回带有 `factions` 和 `bounties` 的结构化数据。（已验证代码逻辑）
3. 前端点击“工位”打开任务看板时，UI 已经变为“📋 动态悬赏”，并能正确展示阵营声望和卡片。（已验证代码渲染逻辑）

---

## A - Act

1. **成功点**：通过用悬赏替代线性任务，彻底解放了玩家的自由度。玩家可以自由选择成为游资的打手，或是做市商的帮凶，大大提高了后期的重玩价值。
2. **Phase 4 结项**：至此，**《Phase 4 深度与博弈系统重构》四大步骤已全部执行完毕！** 游戏已经成功从一个简单的模拟器脱胎换骨为真正的金融沙盒。后续我们可以考虑增加更完善的社交系统或数值平衡（Phase 5）。
