# 坑位难度系统接入方案

> 目标：把“坑与陷阱”设计接入现有主线任务系统、场景化 UI 和 AI 评分流程里，让它成为任务体验的隐藏难度层，而不是一套割裂的新系统。

**日期：** 2026-04-10

---

## 一、接入原则

这次接入不推翻旧设计，而是在旧设计上加一层“暗面”：

1. **保留旧主干**
   - 保留“任务看板 -> 老王开场 -> 任务工作区 -> 提交评分 -> 老王总结 -> 发奖励”的主流程。
   - 保留 34 个主线任务和现有职业晋升路径。
   - 保留场景化 UI 的主框架，不额外造一套独立玩法入口。

2. **坑位系统做成隐藏难度层**
   - `pitfall` 不作为单独玩法展示。
   - 玩家在任务里自然遇到误导、错误默认值、信息遮蔽、时间压力和不可靠 NPC。
   - 是否踩坑，只在任务结束后复盘，不在过程中明确提示。

3. **先改“任务体验”，再改“内容规模”**
   - 先把 quest_3、quest_5 做成可靠试点。
   - 跑通“坑位触发 -> 行为记录 -> 评分折算 -> 老王复盘”闭环后，再扩展到学徒剩余任务和交易员阶段。

---

## 二、现状与主要缺口

当前代码里，坑位系统已经有了数据和后端雏形，但还没有真正接入主流程。

### 2.1 已有基础

- `data/pitfalls.json`、`data/npcs.json`、`data/market-events.json` 已存在。
- [pitfall-engine.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/pitfall-engine.js) 已实现坑位筛选、NPC 建议、心理状态、市场事件。
- [quest.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/quest.js) 已有 `start`、`interact`、`pitfalls/stats` 等路由。
- [schema.prisma](/Users/jieson/Documents/ai-futures-quant-tutorial/game/prisma/schema.prisma) 已有 `pitfallHistory`、`trustScores`、`psychologicalState` 字段。

### 2.2 关键缺口

1. **坑位没有任务内持久化**
   - `start` 和 `interact` 都会重新随机触发坑位。
   - 当前没有“本次任务实际激活了哪些坑”的持久记录。
   - 这会导致评分、复盘和前端表现无法稳定对应。

2. **交互结果没有真正写回用户**
   - `recordPitfall()` 在 `/interact` 里调用了，但结果没有 `prisma.user.update()` 落库。
   - 现在“踩坑统计”接口有字段，实际数据链路并不完整。

3. **评分体系仍是旧版单轨评分**
   - [evaluation.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/evaluation.js) 仍按问答/分析/交易基础分走。
   - 新设计里的“基础分 + 坑位规避分 + NPC 鉴别分”还没进入评分主流程。

4. **前端仍在公开提示答案方向**
   - [task-panel.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/public/js/components/task-panel.js) 还直接渲染 `hints`。
   - quiz/trading 过程里也仍偏“正向教学”，不符合“系统不给提示”的目标。

5. **坑位没有挂到场景系统**
   - 现在场景化 UI 已经建立，但坑位更多还停留在后端概念上。
   - 还没有把“交易大厅/资料室/群聊/NPC 对话/倒计时”等体验接到具体场景组件上。

---

## 三、目标架构

建议把坑位系统接入为一层“任务运行时编排”，挂在现有 quest 流程中间。

### 3.1 总体链路

```text
任务看板
-> 老王开场
-> 开始任务 start
-> 生成本次任务运行时 questRuntime
-> 前端按 questRuntime 渲染误导元素/NPC/事件
-> 玩家交互 interact
-> 记录坑位规避与踩坑行为
-> 提交任务 submit/evaluate
-> 综合评分
-> 老王总结复盘
```

### 3.2 新增核心概念：`questRuntime`

建议把本次任务的运行时状态持久化到 `UserProgress.questProgress[questId]` 里，例如：

```json
{
  "status": "in_progress",
  "startedAt": "2026-04-10T09:00:00.000Z",
  "runtime": {
    "activePitfalls": ["pitfall_overleverage", "pitfall_wrong_stoploss"],
    "npcRoster": ["npc_lao_wang", "npc_broker"],
    "marketEvent": null,
    "interactions": [],
    "pitfallOutcomes": [],
    "revealedTruth": false
  }
}
```

这样可以解决三件事：

1. `start` 后前后端看到的是同一批坑位。
2. `interact` 和 `submit` 可以基于同一份运行时数据评估。
3. 任务结束后可以做稳定复盘和统计累计。

---

## 四、后端接入方案

### 4.1 Quest 路由重构为“开始-交互-提交”闭环

以 [quest.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/quest.js) 为中心做收口：

1. `POST /api/quest/:questId/start`
   - 查任务定义、用户状态、历史踩坑记录。
   - 调用 `PitfallEngine` 只生成一次本次任务的 `runtime`。
   - 把 `activePitfalls`、`npcRoster`、`marketEvent` 写入 `UserProgress.questProgress[questId].runtime`。
   - 返回前端可渲染的任务视图数据。

2. `POST /api/quest/:questId/interact`
   - 不再重新随机坑位。
   - 读取 `runtime.activePitfalls` 评估玩家动作。
   - 记录结构化行为，例如 `set_stop_loss`、`accepted_npc_advice`、`used_quick_trade_button`。
   - 实时更新 `runtime.interactions` 与 `runtime.pitfallOutcomes`。

3. `POST /api/quest/:questId/submit`
   - 先取旧评分系统的基础分。
   - 再从 `runtime.pitfallOutcomes` 计算规避分。
   - 如果涉及 NPC，则统计 NPC 鉴别分。
   - 最终生成统一 `finalEvaluation`，再发奖励、写心理状态、写用户历史。

### 4.2 PitfallEngine 的职责调整

当前 [pitfall-engine.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/pitfall-engine.js) 可以继续保留，但职责需要更明确：

1. `selectPitfalls()` 只负责按任务/阶段/历史筛选候选。
2. `triggerPitfalls()` 只在 `start` 阶段调用一次。
3. 新增 `evaluateInteraction(runtime, action, data)`，统一评估玩家行为。
4. 新增 `buildQuestModifiers(runtime, quest)`，把坑位转换成前端所需的默认值、隐藏项、倒计时、NPC 文案等。
5. `recordPitfall()` 的结果必须真正落库到 `User.pitfallHistory`。

### 4.3 数据模型建议

`User` 模型现有字段够用，短期不必再加表，但建议规范 JSON 结构：

- `pitfallHistory`
  - 改成按 `pitfallId` 聚合的统计结构，便于“同坑踩两次后降低触发概率”。
- `trustScores`
  - 存玩家对 NPC 的主观信任分。
- `psychologicalState`
  - 继续只保留当前态，不做历史流水。

`UserProgress.questProgress[questId]` 建议统一加：

- `runtime`
- `finalEvaluation`
- `attempts`
- `postmortemViewed`

---

## 五、评分系统接入方案

### 5.1 保留旧评分服务，新增综合评分包装层

旧版 [evaluation.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/evaluation.js) 不建议直接推翻，而是作为“基础分引擎”。

新的综合评分建议放在 quest 提交阶段完成：

```text
总分 = 基础分 * 0.6 + 坑位规避分 * 0.25 + NPC 鉴别分 * 0.15
```

对应落地：

1. `quiz/story/analysis/coding/interview`
   - 先走原有基础评分逻辑。

2. `trading/story/analysis`
   - 从 `runtime.pitfallOutcomes` 计算规避分。

3. 存在 NPC 交互的任务
   - 根据玩家采纳谁、信任谁、最终是否被误导，计算 NPC 鉴别分。

### 5.2 老王点评也要升级

[task-dialog.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/public/js/dialogs/task-dialog.js) 的总结弹窗继续保留，但文案结构建议变成：

1. 先给等级和一句老王点评。
2. 再给“你这次踩了哪些坑”的复盘。
3. 最后揭示“哪个 NPC 当时在带偏你”。

这样既延续旧设计的老王风格，也符合新设计的延迟反馈。

---

## 六、前端接入方案

### 6.1 任务面板是第一改造点

[task-panel.js](/Users/jieson/Documents/ai-futures-quant-tutorial/game/public/js/components/task-panel.js) 是最重要的接入点，建议分三步改：

1. **接入 start 返回的 runtime 视图**
   - `show()` 不只是发起开始任务，还要拿到 `runtime` 和 `modifiers`。
   - 后续各任务 UI 按 `modifiers` 渲染。

2. **移除公开提示**
   - quiz 面板移除 `hints` 区。
   - trading 面板移除直给式正确操作提示。
   - 分析任务减少显式引导，保留任务目标但不保留答案方向。

3. **交互过程改成事件上报**
   - 玩家每次关键行为都走 `POST /api/quest/:questId/interact`。
   - 例如切换周期、设置止损、点击快速开仓、采纳某 NPC 建议。

### 6.2 场景系统怎么承接坑位

场景系统不需要重做，只需要让“坑位表现”落到已有场景里：

1. `desk-scene`
   - 承接任务看板、电脑终端、快速进入任务。

2. `trading-floor-scene`
   - 承接 quest_3、quest_5、交易员阶段大多数 trading 任务。
   - 适合放倒计时、行情误导、快速按钮、黑天鹅横幅。

3. `library-scene`
   - 承接“信息不对称”“需要自己查规则”的任务。
   - 可作为 quest_1、quest_11 一类任务的纠错入口。

4. `mentor-office-scene`
   - 承接复盘和毕业考。

5. `phone-dialog` 或 `side-panel`
   - 复用为 NPC 单聊/群聊容器，不必立刻新造一整套聊天框架。

### 6.3 新前端组件建议

建议按“能复用已有容器”为原则新增组件：

- `QuestRuntimeStore`
  - 管理当前任务 runtime、事件、NPC 状态。
- `NpcChatPanel`
  - 初版可基于 `SidePanel` 实现。
- `MarketEventBanner`
  - 顶部横幅，只告知事件发生，不解释。
- `PostmortemPanel`
  - 任务结束后展示踩坑复盘。
- `PitfallTracker`
  - 内部状态组件，不直接给玩家提示。

---

## 七、任务级接入顺序

### 第一阶段：MVP 试点

只做 quest_3 和 quest_5，验证整条链路。

#### quest_3 开仓第一单

接入坑位：

- `pitfall_overleverage`
- `pitfall_order_entry_error`
- 可选 `pitfall_high_leverage`

前端表现：

- 默认仓位改为 80%。
- 加一个显眼的“快速开仓”按钮，点击则跳过止损和确认。
- 手数输入不再给出“推荐值”。

任务目标：

- 先验证“诱导默认值 + 行为记录 + 任务后复盘”。

#### quest_5 止损保命术

接入坑位：

- `pitfall_wrong_stoploss`
- `pitfall_overcautious` 或 `pitfall_fear_early_exit`

前端表现：

- 止损输入框预填一个偏宽值。
- 引入来自不可靠 NPC 的错误止损建议。
- 玩家主动修改为合理止损时，记为规避成功。

任务目标：

- 先验证“NPC 误导 + 正确修正 + 综合评分”。

### 第二阶段：补齐学徒阶段

按现有任务设计逐个接：

1. `quest_1`
   - 交易所 NPC 只说半套规则，资料室能查完整信息。

2. `quest_2`
   - quiz 选项或题干里加入确认偏误式误导。

3. `quest_4`
   - 分析界面突出开仓价，制造锚定效应。

4. `quest_6`
   - 面试题加入“谁在说谎”“哪个建议不可靠”。

### 第三阶段：交易员阶段

核心主题是“假信号、追涨杀跌、手续费磨损、报复性交易”。

- 先做 `quest_8`、`quest_12`、`quest_13`。
- 群聊系统在这一阶段落地最划算。

### 第四阶段：策略师与合伙人阶段

这一阶段重点不再是 UI 诱导，而是：

- 回测报告陷阱
- 未来函数
- 过拟合
- 样本不足
- 黑天鹅和制度变化

这里更适合加强 analysis/coding 类型任务里的“错误模板”和“缺失信息”。

---

## 八、建议的实施顺序

### Sprint 1：打通最小闭环

1. 修正 quest runtime 持久化。
2. 修正 `/interact` 的用户数据落库。
3. 在 `submit` 中接入综合评分。
4. 让 task panel 使用 `start` 返回的 modifiers。
5. 去掉 quest_3、quest_5 的显式 hints。

### Sprint 2：做出可玩的试点体验

1. 给 quest_3 加“诱导默认值”和“快速开仓”。
2. 给 quest_5 加 NPC 错误建议和错误止损预填值。
3. 接入任务结束后的 postmortem 复盘。
4. 增加基础 E2E 测试。

### Sprint 3：扩大学徒阶段覆盖

1. 接 quest_1/2/4/6。
2. 规范 NPC 接口。
3. 把资料室、侧边面板、电话面板复用起来。

### Sprint 4：扩展交易员阶段

1. 群聊系统。
2. 时间压力和排行榜刺激。
3. 更多市场事件和心理状态连锁。

---

## 九、接口调整建议

为了减少后续混乱，建议统一 quest API 语义：

- `GET /api/quest`
- `GET /api/quest/:questId`
- `POST /api/quest/:questId/start`
- `POST /api/quest/:questId/interact`
- `POST /api/quest/:questId/submit`
- `GET /api/quest/npcs`
- `GET /api/quest/npc/:npcId`
- `GET /api/quest/pitfalls/stats`

如果后续要做任务内 NPC 语境，更推荐新增：

- `GET /api/quest/:questId/npc/:npcId`

这样 NPC 建议能根据具体任务上下文生成，而不是全局一句话。

---

## 十、测试与验收

### 10.1 单元测试

新增：

- `test/test-pitfall-engine.js`
- `test/test-quest-runtime.js`
- `test/test-pitfall-scoring.js`

覆盖点：

- 同一任务只生成一次 runtime。
- 已学会的坑触发概率下降。
- NPC bias 输出符合配置。
- submit 时综合评分稳定。

### 10.2 E2E 测试

新增：

- `test/test-quest3-pitfall-flow.js`
- `test/test-quest5-stoploss-trap.js`

覆盖点：

1. 玩家使用默认高仓位，任务后被识别为踩坑。
2. 玩家主动设置合理止损，规避成功。
3. 玩家采纳不可靠 NPC 建议，最终复盘能揭示来源。

### 10.3 人工验收标准

验收不看“坑位功能有没有代码”，而看体验是否成立：

1. 玩家过程中不会被系统直接提醒“这里是坑”。
2. 玩家任务结束后能看懂自己错在哪。
3. 老王总结仍然像旧版任务系统，而不是突然切成另一款产品。
4. 同一坑不会在短时间内机械重复刷脸。

---

## 十一、最终建议

这套设计最适合的接法，不是把它做成一个“大重构”，而是做成对现有任务系统的“第二层规则”。

具体建议是：

1. **保留旧任务骨架和老王叙事**，这是游戏的可理解入口。
2. **把坑位系统收口到 quest runtime**，这是技术上最关键的一步。
3. **先用 quest_3 和 quest_5 打样**，因为这两关最容易体现“诱导错误 -> 玩家选择 -> 复盘学习”。
4. **前端尽量复用现有场景、SidePanel、TaskDialog**，先把体验打通，再考虑做更重的群聊 UI。

如果按这个路线做，整个项目不会被拆成两套系统，而会自然升级成“有真实摩擦感的学习游戏”。
