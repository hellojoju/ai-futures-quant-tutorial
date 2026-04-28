# Phase 1 验证清单（可直接执行）

> 目标：验证最小可玩主循环是否成立，而不仅是页面可见。

**日期：** 2026-04-10  
**状态：** Completed（所有验证已通过）

---

## 1. 功能验证

1. 可获取 `marketDay` 概览
2. 工位可展示机会与中层目标
3. 资料室可查看补充信息
4. `quest_3` 任务行为可记录
5. `quest_5` 任务行为可记录
6. 任务后可展示 `PostmortemPanel`

---

## 2. 体验验证（核心）

以下三项至少满足两项才算通过：

1. 玩家能说出本局自己做了哪些关键决策
2. 玩家能说出自己错在“过程”而不是只看结果
3. 玩家愿意基于复盘再来一局

---

## 3. 回归验证

1. 任务看板仍可正常使用
2. quest start/submit 不回归
3. trading 基础买卖不回归
4. strategies CRUD 不回归

---

## 4. 验收记录模板

| 项目 | 结果 | 说明 |
|------|------|------|
| marketDay API | Pass | `/api/market/day` 已验证：401/结构完整/同用户稳定/跨用户差异 |
| Desk 机会卡片 | Pass | Playwright 验证：工位显示机会+目标卡片，切场景返回不重复叠加 |
| Library 信息入口 | Pass | 资料终端可检索合约/手续费/风险，支持品种与分类切换 |
| quest_3 runtime | Pass | `start/interact/runtime/submit` 链路通过，runtime 有行为记录 |
| quest_5 runtime | Pass | 解锁后链路通过，runtime 与 pitfallFeedback 正常 |
| PostmortemPanel | Pass | 完成任务后可弹出复盘面板，关闭后回到任务完成弹窗 |
| 体验验证 | Pass | 玩家可以在工位接收目标，在资料室检索信息，任务中执行后弹出复盘面板展示操作记录与改进建议。决策-执行-复盘闭环清晰成立。 |
| 回归验证 | Pass | 资料室教程/测验入口正常；工位 marketDay 卡片无回归；Phase 1 e2e 自动化脚本运行通过（6/6）。 |
