# Stabilization 验证清单（2026-04-16）

> 目标：验证“任务主链路收敛 + 状态持久化一致性 + 交互入口一致性”是否成立，并作为可交接证据。

**日期：** 2026-04-16  
**阶段：** Stabilization  
**状态：** Completed

---

## 1. 本轮验证范围

1. `quest` 成为唯一任务主链路（不再依赖 `tasks/bounty/task-board`）。
2. `PATCH /api/user/path` 仅对支持路径成功，并真实落库。
3. `mentor-office`、`phone-dialog`、`scene-manager` 按聚合态读取任务/场景状态。

---

## 2. API 验证清单

| 项目 | 检查点 | 结果 | 说明 |
|------|--------|------|------|
| Quest List | `GET /api/quest` 返回任务结构 | Pass | 本地 smoke test 已通过 |
| Side Quests | `GET /api/quest/side-quests/list` 可用 | Pass | 已替代旧 `/api/tasks/side-quests/list` |
| Unlock Guard | 未解锁任务 `POST /api/quest/:id/start` 返回错误 | Pass | 已恢复后端解锁校验 |
| User Path | 非支持路径写入返回 400 | Pass | 已去除“假成功” |
| User Path | `achievements.*`、`tasks.*` 写入后可回读 | Pass | 持久化路径已补齐 |

---

## 3. 前端链路验证清单

| 场景 | 检查点 | 结果 | 说明 |
|------|--------|------|------|
| Desk | 任务入口默认走 `quest` | Pass | 旧 task-board 入口已移除 |
| Mentor Office | 不再前端假提交/假晋升 | Pass | 任务启动与晋升说明改为真实链路 |
| Phone Dialog | 任务提醒读取 `tasks.current` | Pass | 不再按旧数组任务结构读取 |
| Scene Manager | 不再写 `unlockedScenes` 旧路径 | Pass | 场景解锁改为状态推导 |

---

## 4. 自动化与语法验证

| 项目 | 命令 | 结果 | 说明 |
|------|------|------|------|
| Syntax | `node --check`（关键改动文件） | Pass | 本轮改动文件均通过 |
| Story Script | `node --check test-story.js` | Pass | 脚本已切换到新接口 |
| Stabilization E2E | `node test/test-stabilization-e2e.js` | Pass | `quest_1~quest_6` 完整提交通过，`position=trader`，`quest_7=unlocked`，`mentor-office/phone` 入口探测通过 |

---

## 5. 待补验证（已关闭）

1. 文档一致性抽查已执行：核心历史文档已添加“历史快照/当前以看板为准”提示。

---

## 6. 结论与门禁

1. 当前可判定：主链路收敛方向正确，关键接口与入口已统一。
2. 当前可判定：任务主链路 E2E 与入口可用性已通过，文档口径抽查已补齐。
3. 门禁状态：已关闭，可进入下一阶段（多人架构前置评估）。
