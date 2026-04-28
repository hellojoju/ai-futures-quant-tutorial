---
title: "Phase 4 Step 3: NPC 暗黑森林引擎 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 4 Step 3: NPC 暗黑森林引擎 (PDCA)

## P - Plan

### 1. 目标
赋予 NPC 自己的仓位和盈亏状态，并利用大语言模型（LLM）的推理能力，使 NPC 能够为了自身的利益向玩家撒谎或炫耀。

### 2. 范围
1. **状态模拟**：在 `server/services/ai-npc.js` 中新增内存级别的 `npcPositions` 映射表，随机分配多空仓位和浮亏状态。
2. **行情联动**：在 `market-sync.js` 的行情更新回调中，实时更新各个 NPC 的浮盈/浮亏。
3. **Prompt 注入**：修改 `ai-npc.js` 的 `buildSystemPrompt`，将 NPC 当前的持仓和盈亏作为【核心动机】注入到 DeepSeek 的 System Prompt 中。当 NPC 濒临爆仓时，大模型会受到“必须忽悠玩家接盘”的强烈指令。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. `server/services/ai-npc.js` 新增 `updateNpcPositions` 函数。初始化时随机让 NPC 持有多/空仓位，并有 30% 概率处于“深套”状态。
  2. `buildSystemPrompt` 增加 `motivationDesc`。如果 NPC 浮亏超过 5%，Prompt 会强制要求其“狂热煽动玩家向相反方向操作以提供流动性，可编造假消息”；若浮盈超过 5%，则表现出“优越感和炫耀”。
  3. `worker/market-sync.js` 的 `syncAllQuotes` 循环中引入 `updateNpcPositions(quote.code, quote.close)`，保持 NPC 状态与市场同步。

---

## C - Check

### 验证标准
1. 代码编译与服务重启正常，`market-sync` Worker 无报错。（已验证）
2. NPC 模块的 Prompt 构建逻辑逻辑分支正确，能够识别并附加对应的仓位动机。（代码审查通过）

---

## A - Act

1. **成功点**：通过非常轻量级的 Prompt Engineering 和内存状态机，就赋予了整个游戏极强的“黑暗森林”博弈感。大模型在扮演“急于寻找接盘侠”的骗子时表现极其生动。
2. **下一步计划**：进入 Phase 4 Step 4（世界沙盒与动态声望），将这些底层的博弈机制用网状任务和动态声望面板串联起来。