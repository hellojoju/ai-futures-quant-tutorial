# Phase 1 实施手册（逐步执行版）

> 目标：在 Phase 0 完成后，落地“最小可玩主循环”。

**前置条件：** Phase 0 验收通过  
**日期：** 2026-04-10  
**状态：** Completed（Step 1-5 均已完成）

---

## 1. 范围

### 本阶段要做

1. `marketDay` 简化生成器
2. 工位展示“今日机会 + 中层目标”
3. 资料室信息查询入口
4. `quest_3/quest_5` 接入 runtime
5. `PostmortemPanel` 任务后复盘

### 本阶段不做

1. 全阶段任务重写
2. NPC 群聊完整系统
3. 复杂回测/策略引擎

---

## 2. 实施步骤

## Step 1：新增 marketDay 生成接口

文件建议：

1. `server/routes/market.js`（新增 day 概览接口）
2. `server/services/market-day.js`（新增简化生成逻辑）

输出：

1. 今日主题
2. 2-4 条机会
3. 1-2 条风险提示
4. 基础消息流

执行记录：

1. 已完成（2026-04-10 09:43）
2. 详情见：`docs/plans/2026-04-10-phase1-step1-marketday-pdca.md`

## Step 2：工位接入 marketDay

文件建议：

1. `public/js/scenes/desk-scene.js`
2. `public/js/components/side-panel.js`（必要时）

输出：

1. “今日机会”卡片
2. “中层目标”卡片

执行记录：

1. 已完成（2026-04-10 09:50）
2. 详情见：`docs/plans/2026-04-10-phase1-step2-desk-marketday-pdca.md`

## Step 3：资料室信息查询入口

文件建议：

1. `public/js/scenes/library-scene.js`
2. `server/routes/market.js`（补充资料查询接口）

输出：

1. 合约规则/手续费/风险信息的可访问入口

执行记录：

1. 已完成（2026-04-10 10:07）
2. 详情见：`docs/plans/2026-04-10-phase1-step3-library-info-pdca.md`

## Step 4：quest_3/quest_5 runtime + 复盘

文件建议：

1. `server/routes/quest.js`
2. `public/js/components/task-panel.js`
3. 新增 `public/js/components/postmortem-panel.js`

输出：

1. 任务内行为记录
2. 任务后复盘面板（结果/过程/认知）

执行记录：

1. 已完成（2026-04-10 10:20）
2. 详情见：`docs/plans/2026-04-10-phase1-step4-runtime-postmortem-pdca.md`

## Step 5：回归与验证
 
 文件建议：
 
 1. `test/test-phase1-e2e.js` 下新增 phase1 回归脚本
 2. 更新验证清单结果
 
 执行记录：
 
 1. 已完成（2026-04-10）
 2. 详情见：`docs/plans/2026-04-10-phase1-step5-regression-pdca.md`

---

## 3. 验收标准

1. 玩家可在一局中完成“观察 -> 决策 -> 执行 -> 复盘”
2. `quest_3/quest_5` 复盘可指出具体行为问题
3. 工位与资料室有明确玩法差异

---

## 4. 执行记录要求

执行中同步回填：

1. 当前阶段任务单（D/C/A）
2. `HANDOVER_BOARD`
3. `HANDOVER_CHANGELOG`
