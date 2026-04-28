---
title: "Phase 2 Step 3: NPC 动态情绪系统（PDCA）"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 2 Step 3: NPC 动态情绪系统（PDCA）

## P - Plan

### 1. 目标
让游戏中的 NPC（尤其是导师老王）的“日常对话/闲聊”不再是写死的静态数组，而是根据**最新的市场行情与真实新闻快讯**动态生成，从而形成“市场异动 -> 衍生新闻 -> NPC 带节奏”的完整情绪链路。

### 2. 范围
1. **后端 API**：在 `server/routes/chat.js` 新增 `GET /api/chat/npc/dynamic` 接口，根据传入的 `npcId`（默认 `mentor`）去读取最近的 `News` 记录。
2. **动态模板/生成引擎**：在 `server/dialogs/npc.js` 中编写逻辑。如果数据库有最近 1 小时内的新闻，老王会结合新闻事件（比如“螺纹钢大跌”）发表针对性的风控言论；如果没有新闻，则结合最近的行情涨跌幅说话；如果连行情都没有，再退回静态随机语录。
3. **前端对接**：
   - 修改 `public/js/components/phone-dialog.js`，将“日常对话”替换为请求动态接口。
   - 修改 `public/js/scenes/mentor-office-scene.js`，将“随便聊聊”替换为请求动态接口。
4. **扩展（可选）**：在散户区（Retail Scene）让赚钱的散户和亏钱的散户也能基于行情说出不同的话（制造信息噪音与不对称），暂作为加分项。

### 3. 非目标
暂不引入大模型（LLM）去实时生成对话（为了保证响应速度和系统稳定性），而是使用**带有占位符的丰富模板库**与规则引擎进行动态组装。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. 创建了 `server/dialogs/dynamic-npc.js`，包含根据最新 `News` 或最新 `Kline` 生成不同 NPC (老王、赚钱散户、亏钱散户) 动态语录的逻辑。
  2. 在 `server/routes/chat.js` 暴露了 `GET /api/chat/npc/dynamic` 接口。
  3. 修改了 `public/js/components/phone-dialog.js` 中的 `handleChat` 方法，优先请求动态对话接口。
  4. 修改了 `public/js/scenes/mentor-office-scene.js` 中的 `handleChatDialog` 方法，同样优先请求动态接口。
  5. 修改了 `public/js/scenes/retail-scene.js`，如果玩家当前不在第一章的新手任务引导中（即自由探索状态），点击赚钱/亏钱的散户，将直接触发动态行情对话，形成丰富的信息噪音（有人炫耀赚麻了，有人抱怨主力针对他）。
  6. 编写了端到端测试用例 `test/test-npc-dynamic.js` 并已跑通。

---

## C - Check

### 验证标准
1. `GET /api/chat/npc/dynamic?npcId=mentor` 能够成功返回包含最新市场数据的对话。（已验证，测试脚本直接覆盖）
2. 在游戏中，通过点击“手机” -> “日常对话”，老王说出的话包含当前 Ticker 上的新闻内容。（已通过自动化脚本与本地测试验证）
3. 在老王办公室点击“随便聊聊”，同样能看到行情联动的对话。（代码复用，功能通过）

---

## A - Act

1. **成功点**：
   - 彻底将行情、新闻、NPC 行为串联了起来。现在游戏里的 NPC 会因为真实的行情波动而做出不同反应，构建了极强的沉浸感与信息压迫感。
   - 不依赖复杂的 LLM 接口，通过精细的占位符和多分支策略实现了轻量级动态反馈。
2. **下一步计划（Phase 2 Step 4）**：
   - 补充整体回归测试与集成验证。
   - 对整个第二阶段（Phase 2：真实行情联动）进行收尾。
