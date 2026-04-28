# 项目交接执行指南（给新接手同学）

> 目标：让未参与过本项目的人，在 30-60 分钟内理解全貌，并在 1-2 小时内开始按计划执行开发。

> 说明（2026-04-16）：本文件是历史基线指南，当前执行状态以 `docs/process/HANDOVER_BOARD.md` 与 `docs/plans/2026-04-16-current-stability-handover-pdca.md` 为准。

**版本：** v1.0  
**日期：** 2026-04-10

---

## 1. 先看什么（固定阅读顺序）

按顺序阅读，不要跳：

1. `docs/reports/2026-04-10-project-current-state-audit.md`
2. `docs/plans/2026-04-10-project-master-plan-pdca.md`
3. `docs/process/2026-04-10-pdca-delivery-standard.md`
4. `docs/plans/2026-04-10-phase0-unification-pdca.md`
5. `docs/plans/2026-04-10-phase0-implementation-playbook.md`
6. `docs/reports/2026-04-10-phase0-validation-checklist.md`

如果你只看一份就开始写代码，后续大概率返工。

---

## 2. 项目当前状态（一句话版）

项目已经有“可运行的游戏壳和主线内容”，但底层状态链路未统一。  
当前第一优先不是加新玩法，而是先做 `Phase 0`：统一状态源，打通后续重构基础。

---

## 3. 当前迭代目标（只做这件事）

本轮目标：

1. `trading` 改为 Prisma + Session
2. `strategies` 改为 Prisma + Session
3. `user` 返回真实聚合数据
4. `quest interact` 修复运行时一致性

本轮明确不做：

1. 不做 `marketDay`
2. 不做 NPC 群聊 UI
3. 不做学徒 6 关内容重写
4. 不做视觉改版

---

## 4. 执行角色和交付物

### 4.1 执行角色

1. 执行者：负责按任务单实现
2. 验收者：按验证清单逐条通过

### 4.2 交付物（必须全部有）

1. 代码改动
2. 执行记录（Do）
3. 验证结果（Check）
4. 复盘与改进行动（Act）

---

## 5. 每天怎么推进（建议节奏）

### Day 1

1. 完成 `trading` 路由迁移
2. 完成对应接口自测

### Day 2

1. 完成 `strategies` 路由迁移
2. 完成对应接口自测

### Day 3

1. 完成 `user` 聚合增强
2. 完成 `quest interact` 一致性修复
3. 全量回归和问题修复

如果遇到阻塞，不要跳任务，先记录偏差再处理。

---

## 6. 开始开发前检查（门禁）

必须全部满足才允许进入编码：

1. 你已读完“阅读顺序”的文档
2. 当前任务的 `Plan` 已确认
3. 当前任务的“非目标”明确
4. 验证清单存在并可执行
5. 回滚方案明确

---

## 7. 完成开发后检查（验收）

必须全部满足才允许宣告完成：

1. 功能通过
2. 数据一致
3. 回归通过
4. 文档回填完整
5. Act 改进项已写

---

## 8. 常见误区（务必避免）

1. 一边实现一边扩功能范围
2. 看到 UI 能点就算完成
3. 只测 happy path
4. 不回填 Do/Check/Act 记录
5. 跳过非目标约束

---

## 9. 快速启动命令

```bash
cd /Users/jieson/Documents/ai-futures-quant-tutorial/game
npm install
npx prisma generate
npm start
```

---

## 10. 交接结论

这份指南的目的不是“介绍项目”，而是“让你不迷路地执行当前迭代”。  
如果执行时发现计划有歧义，先更新计划文档，再改代码。
