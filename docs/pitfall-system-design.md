# 坑位 × NPC × 市场事件 系统设计文档

> 期货量化交易养成游戏 — 核心玩法整合方案

---

## 一、设计理念

**核心一句话：系统不提示，玩家自己踩坑自己学。**

整个系统围绕"隐蔽触发 → 行为评估 → 后果反馈 → 经验沉淀"的闭环设计。玩家在游戏过程中不会看到"这是一个坑位测试"的提示，所有坑位、NPC建议、市场事件都自然嵌入任务流程，玩家在不知不觉中暴露交易心理弱点，然后通过实际后果学习。

---

## 二、系统架构总览

```
┌─────────────────────────────────────────────────────────┐
│                      前端 UI 层                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │
│  │ 任务面板  │  │ 交易操作  │  │ NPC对话   │  │ 状态面板 │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬────┘ │
└───────┼─────────────┼─────────────┼──────────────┼──────┘
        │             │             │              │
        ▼             ▼             ▼              ▼
┌─────────────────────────────────────────────────────────┐
│                     API 路由层                            │
│  GET  /api/quest/          → 任务列表                     │
│  GET  /api/quest/:questId  → 任务详情                     │
│  POST /api/quest/:questId/start → 开始任务                 │
│  POST /api/quest/:questId/submit → 提交答案               │
│  GET  /api/quest/npcs      → 可用NPC列表                  │
│  GET  /api/quest/npc/:npcId → NPC建议                    │
│  POST /api/quest/:questId/interact → 任务交互(踩坑触发)    │
│  GET  /api/quest/pitfalls/stats → 踩坑统计               │
└─────────────────────────────────────────────────────────┘
        │             │             │              │
        ▼             ▼             ▼              ▼
┌─────────────────────────────────────────────────────────┐
│                     业务服务层                            │
│  ┌──────────────┐  ┌──────────────┐                     │
│  │ PitfallEngine│  │  QuestService│                     │
│  │ ·trigger     │  │  ·start      │                     │
│  │ ·evaluate    │  │  ·submit     │                     │
│  │ ·psychState  │  │  ·unlock     │                     │
│  │ ·trustScore  │  │  ·progress   │                     │
│  └──────┬───────┘  └──────┬───────┘                     │
│         │                 │                              │
│  ┌──────┴─────────────────┴──────┐                      │
│  │     DeepSeek AI (NPC对话)      │                      │
│  └───────────────────────────────┘                      │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│                     数据持久层                            │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ User     │  │ UserProgress │  │  data/*.json     │  │
│  │ ·position│  │ ·questProg   │  │  · quests.json   │  │
│  │ ·psych   │  │  ·answers    │  │  · pitfalls.json │  │
│  │ ·trust   │  │  ·attempts   │  │  · npcs.json     │  │
│  │ ·pitfall │  │              │  │  · market-events │  │
│  └──────────┘  └──────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## 三、核心流程：坑位系统

### 3.1 触发时机

坑位在**任务开始时**隐蔽触发，玩家无感知。流程如下：

```
玩家点击"开始任务"
       │
       ▼
POST /api/quest/:questId/start
       │
       ├── 检查解锁条件（前置任务是否完成）
       ├── 创建/更新 userProgress
       ├── PitfallEngine.triggerPitfalls(quest, user)
       │     │
       │     ├── 根据 quest.type 筛选匹配坑位
       │     ├── 根据 quest.difficulty 过滤难度
       │     ├── 根据 pitfallHistory 降低已踩坑的重复概率
       │     └── 随机选择 1-3 个坑位
       ├── PitfallEngine.rollMarketEvent(user.position)
       │     └── 按概率触发市场事件（可能为 null）
       ├── 将 activePitfalls 和 activeMarketEvent 存入进度
       └── 返回任务数据（不告知坑位信息）
```

**关键设计**：`start` 接口返回的 `pitfallCount` 和 `marketEvent` 字段仅用于调试，**生产环境前端不展示这些信息**。玩家只知道任务开始了，不知道背后已经埋了坑。

### 3.2 评估时机

坑位评估发生在**玩家提交任务答案时**：

```
玩家提交答案
       │
       ▼
POST /api/quest/:questId/submit
       │
       ├── 获取 questProgress[questId].activePitfalls
       ├── 遍历每个坑位，调用 evaluatePitfallAvoidance(pitfall, action, data)
       │     │
       │     ├── pitfall_overleverage → 检查 positionSize <= 50
       │     ├── pitfall_high_leverage → 检查 leverage <= 5
       │     ├── pitfall_revenge_trade → 检查 !aggressiveAfterLoss
       │     ├── pitfall_debt_grind → 检查 !addPositionOnLoss
       │     ├── pitfall_chase_pump → 检查 !chaseAfterRise
       │     ├── pitfall_overcautious → 检查 participate && !extremeCaution
       │     └── 默认 → Math.random() > 0.6
       ├── 记录踩坑历史 recordPitfall(user, pitfallId, questId, avoided)
       ├── 如果踩坑了：
       │     ├── 奖励金钱扣除 15% × 踩坑数量
       │     └── 奖励经验 × 0.8（如果有坑）
       └── 返回结果（包含 pitfallFeedback）
```

### 3.3 任务交互中间节点

`POST /api/quest/:questId/interact` 提供任务过程中的交互点：

- 玩家在任务进行中做出操作决策（如调整仓位、改变策略）
- 系统实时评估是否触发对应坑位
- 返回即时反馈但不明确说是"坑位"，而是以游戏内自然的方式呈现后果
- 同时记录踩坑历史，用于后续评估

**使用场景举例**：
- 玩家在"止损设置"任务中，中途修改了止损点位
- 系统在 interact 中检测到这个行为，触发对应的"不设止损"坑位
- 玩家看到的结果是"你的止损设置导致了额外亏损"，而非"你踩了一个坑"

### 3.4 踩坑统计面板

`GET /api/quest/pitfalls/stats` 返回：

```json
{
  "success": true,
  "data": {
    "pitfallHistory": {
      "encountered": [
        { "pitfallId": "pitfall_overleverage", "questId": "quest_3", "avoided": false, "timestamp": "..." },
        { "pitfallId": "pitfall_high_leverage", "questId": "quest_3", "avoided": true, "timestamp": "..." }
      ],
      "stats": { "total": 12, "avoided": 5 }
    },
    "psychologicalState": { "state": "fomo", "intensity": 0.6 },
    "trustScores": { "npc_laoli": 0.72, "npc_xiaomei": 0.45 }
  }
}
```

这是玩家**复盘学习**的入口，可以看到自己踩过哪些坑、哪些规避成功、心理状态趋势、对各NPC的信任度。

---

## 四、核心流程：NPC 系统

### 4.1 NPC 解锁与定位

| NPC | 解锁阶段 | 角色定位 | 可信度 | 认知偏差 |
|-----|---------|---------|-------|---------|
| 老李 (npc_laoli) | apprentice | 老交易员 | 0.8 | 无（靠谱） |
| 小明 (npc_xiaoming) | apprentice | 同龄散户 | 0.4 | survivor_bias |
| 王姐 (npc_wangjie) | trader | 营业部大姐 | 0.6 | pump_and_dump |
| 赵老师 (npc_zhaolaoshi) | trader | 大V老师 | 0.3 | scam |
| 陈策 (npc_chence) | strategist | 量化研究员 | 0.9 | 无（靠谱） |
| 老钱 (npc_laoqian) | strategist | 私募老板 | 0.5 | overcautious |
| 韩冰 (npc_hanbing) | partner | 机构交易员 | 0.85 | 无（靠谱） |
| 刘洋 (npc_liuyang) | partner | 同行竞争者 | 0.35 | revenge |

### 4.2 NPC 对话流程

```
玩家查看可用NPC → GET /api/quest/npcs
       │
       └── 返回当前阶段解锁的NPC列表 + 信任分数
              │
              ▼
玩家选择NPC咨询 → GET /api/quest/npc/:npcId
       │
       ├── PitfallEngine.getNpcAdvice(npcId, context)
       │     │
       │     ├── 根据NPC的bias类型生成有偏差的建议
       │     ├── pump_and_dump: "这波稳了，满仓干！"
       │     ├── survivor_bias: "我之前这么干赚了好几把"
       │     ├── scam: "交299加入VIP群"
       │     ├── overcautious: "太危险了，空仓观望"
       │     ├── revenge: "亏了？加大仓位一把翻回来！"
       │     └── 无偏差: "注意控制仓位，别太激进"
       ├── trustHint 提示（"总体可靠" / "需要自行判断" / "建议谨慎"）
       └── 返回建议内容
              │
              ▼
玩家根据建议做出决策 → POST /api/quest/:questId/submit
       │
       ├── 如果NPC建议是坑（偏差NPC），玩家盲从 → 踩坑
       ├── 如果玩家独立思考，做出合理决策 → 规避
       └── 更新对该NPC的信任分数
```

### 4.3 信任分数动态调整

- 采纳靠谱NPC（老李、陈策、韩冰）的正确建议 → trustScore += 0.05
- 发现偏差NPC的建议导致亏损 → trustScore -= 0.1
- 信任分数影响NPC建议的呈现方式（高信任时提示更正面，低信任时提示更谨慎）

### 4.4 AI NPC 对话（DeepSeek 集成 — 后续扩展）

当前系统使用预生成的偏差建议文案。后续接入 DeepSeek API 后：

```javascript
// 伪代码：AI NPC 对话生成
async function generateAiNpcDialogue(npc, questContext, userHistory) {
  const prompt = buildNpcPrompt({
    npcPersona: { name: npc.name, role: npc.role, bias: npc.bias, trustworthiness: npc.trustworthiness },
    questContext: { questName: questContext.name, questType: questContext.type },
    userHistory: { pastPitfalls: userHistory.pitfallHistory, psychState: userHistory.psychologicalState }
  });

  const response = await deepseek.chat(prompt);
  return response.content;
}
```

AI NPC 的优势：
- 对话更自然，根据玩家历史动态调整
- 可以记住之前的对话上下文
- 偏差更加隐蔽，不像预生成文案那样容易识别

---

## 五、核心流程：市场事件系统

### 5.1 触发机制

市场事件在**任务开始时**按概率触发，与坑位并行：

```javascript
// 触发逻辑（已在 pitfall-engine.js 中实现）
rollMarketEvent(userStage) {
  const applicable = marketEventsData.filter(e => e.minDifficulty <= userIdx + 1);
  for (const event of applicable) {
    if (Math.random() < event.probability) {
      return event;
    }
  }
  return null;
}
```

### 5.2 市场事件类型

| 事件 | 触发概率 | 影响 | 对应学习点 |
|------|---------|------|-----------|
| 闪崩 | 5% | 价格瞬间下跌 20%+ | 止损的重要性 |
| 暴涨 | 5% | 价格瞬间上涨 30%+ | FOMO 心理考验 |
| 流动性枯竭 | 3% | 无法平仓 | 仓位控制 |
| 政策突变 | 4% | 相关品种涨跌停 | 风险分散 |
| 黑天鹅 | 2% | 极端行情 | 压力测试 |

### 5.3 市场事件与坑位的联动

市场事件和坑位可以**叠加触发**，制造复合挑战：

**场景示例**：
1. 任务：设置止损策略
2. 触发的坑位：`pitfall_overleverage`（满仓梭哈）
3. 同时触发的市场事件：闪崩（-25%）
4. 结果：满仓 + 闪崩 = 巨额亏损（如果没设止损）
5. 学习点：即使没有满仓，不设止损在黑天鹅事件中也致命

这种联动让学习效果更深刻——玩家不仅在普通情况下学，在极端情况下也学。

---

## 六、心理状态系统

### 6.1 状态机

```
                big_win                    consecutive_loss / big_loss
normal ──────────────────→ overconfident ────────────────────────────→ frustrated
  │                                                                    │
  │ fomo                                                               │ recover
  ▼                                                                    │
fomo ──────────────────→ revenge ←─────────────────────────────────────┘
         aggressive behavior
```

### 6.2 状态对游戏的影响

| 心理状态 | 游戏影响 | 解锁NPC建议变化 |
|---------|---------|----------------|
| normal | 无 | 正常 |
| fearful | 交易犹豫，提交时间延长 | 更多保守建议出现 |
| frustrated | 容易接受报复性建议 | revenge型NPC建议更频繁 |
| overconfident | 倾向于加大仓位 | pump类建议看起来更可信 |
| fomo | 容易追涨 | 错过机会的焦虑感增加 |
| revenge | 高风险行为概率增加 | 更可能采纳激进建议 |

### 6.3 心理触发条件

在 `analyzePsychTrigger` 中定义：

- `consecutive_loss`: 连续低分（score < 30）且已有一定心理强度
- `big_win`: 高分通过（score >= 90）且当前状态为 normal
- `fomo`: 玩家行为中标记了 fomoBehavior
- `revenge`: 玩家行为中标记了 revengeTrading
- `big_loss`: 玩家行为中标记了 bigLoss

心理状态自然衰减：每次更新时 intensity × 0.8，防止永久锁定在某种状态。

---

## 七、与现有游戏流程的整合

### 7.1 完整任务生命周期

```
任务列表页面
    │
    ├── GET /api/quest/
    │     └── 显示所有任务 + 解锁状态 + 完成状态
    │
    ▼
玩家选择任务 → 任务详情页面
    │
    ├── GET /api/quest/:questId
    │     └── 显示任务描述、目标、奖励
    │
    ▼
玩家点击"开始任务"
    │
    ├── POST /api/quest/:questId/start
    │     ├── 检查解锁条件
    │     ├── 标记任务 in_progress
    │     ├── 隐蔽触发 1-3 个坑位
    │     ├── 概率触发市场事件
    │     └── 返回任务内容
    │
    ▼
任务进行中（可选交互）
    │
    ├── POST /api/quest/:questId/interact
    │     ├── 玩家做出中间决策
    │     ├── 实时评估坑位规避
    │     └── 返回即时反馈
    │
    │     ┌─────────────────────────┐
    │     │ 玩家可随时咨询NPC        │
    │     │ GET /api/quest/npcs     │
    │     │ GET /api/quest/npc/:id  │
    │     └─────────────────────────┘
    │
    ▼
玩家提交答案
    │
    ├── POST /api/quest/:questId/submit
    │     ├── 评分（grade A-D）
    │     ├── 评估坑位规避结果
    │     ├── 应用奖励（扣减踩坑惩罚）
    │     ├── 更新心理状态
    │     ├── 检查是否触发晋升
    │     └── 返回结果（含坑位反馈）
    │
    ▼
任务完成/失败
    │
    ├── 如果通过 → 解锁下一个任务 + 发放奖励
    ├── 如果失败 → 可以重试（attempts +1）
    └── 毕业考通过 → position 晋升
```

### 7.2 各阶段游戏特色

| 阶段 | 坑位密度 | NPC可用性 | 市场事件 | 学习重点 |
|------|---------|----------|---------|---------|
| apprentice | 低(1-2个) | 老李、小明 | 无 | 基础认知：满仓、高杠杆的危害 |
| trader | 中(1-3个) | + 王姐、赵老师 | 低概率 | 技术分析中的心理陷阱 |
| strategist | 中高(2-3个) | + 陈策、老钱 | 中概率 | 策略开发中的偏差 |
| partner | 高(2-4个) | + 韩冰、刘洋 | 高概率 | 管理决策、风险预算 |

### 7.3 奖励与惩罚矩阵

```
基础奖励（任务定义）:
  money: 1000
  experience: 100
  skillPoints: 10

踩坑惩罚:
  每踩一个坑:
    money_penalty = base_money × 15%
    experience × 0.8
    skillPoints 不变

市场事件影响:
  正面事件: money × 1.2
  负面事件: money × 0.8

心理状态影响:
  overconfident: 更容易踩 leverage 类坑
  fearful: 更容易踩 overcautious 类坑
  revenge: 更容易踩 revenge_trade 类坑

最终奖励 = base × (1 - pitfall_count × 0.15) × market_event_multiplier
```

---

## 八、数据流与状态管理

### 8.1 核心数据结构

**User 模型扩展字段**：
```javascript
{
  position: 'apprentice' | 'trader' | 'strategist' | 'partner',
  experience: number,
  money: number,
  skillPoints: number,
  pitfallHistory: {
    encountered: [{ pitfallId, questId, avoided, timestamp }],
    stats: { total, avoided }
  },
  psychologicalState: {
    state: 'normal' | 'fearful' | 'frustrated' | 'overconfident' | 'fomo' | 'revenge',
    intensity: number (0-1),
    triggeredBy: string,
    lastUpdated: ISO8601
  },
  trustScores: {
    [npcId: string]: number (0-1)
  }
}
```

**UserProgress 模型**：
```javascript
{
  userId: string,
  questProgress: {
    [questId: string]: {
      status: 'locked' | 'unlocked' | 'in_progress' | 'completed' | 'failed',
      completed: boolean,
      completedAt: ISO8601,
      startedAt: ISO8601,
      score: number,
      grade: 'A' | 'B' | 'C' | 'D',
      answers: any,
      evaluation: string,
      attempts: number,
      activePitfalls: string[],      // 当前任务触发的坑位
      activeMarketEvent: string | null  // 当前触发的市场事件
    }
  }
}
```

### 8.2 状态流转图

```
[任务锁定] ──(前置完成)──→ [任务解锁]
                              │
                         (点击开始)
                              ▼
                        [进行中] ────┐
                              │     │
                         (提交答案)   │ interact
                              │     │
                    ┌───── 评估 ────┘
                    │
              ┌─────┴─────┐
              │           │
         [通过]        [失败]
              │           │
         解锁下一个    可重试
              │
         (如果是毕业考)
              ▼
         [晋升下一阶]
```

---

## 九、前端 UI 设计方案

### 9.1 任务页面

```
┌─────────────────────────────────────────────────┐
│  📋 任务大厅                                    │
├─────────────────────────────────────────────────┤
│                                                 │
│  当前等级: 学徒 (apprentice)                      │
│  经验: 450/1000  |  资金: $5,200  |  技能点: 8    │
│                                                 │
│  ┌─ 学徒阶段 ──────────────────────────────┐     │
│  │ ✓ 认识期货市场 (已完成)                   │     │
│  │ 🔒 了解期货品种 (未解锁)                  │     │
│  │ 🔒 第一次交易 (未解锁)                    │     │
│  │ ...                                      │     │
│  └──────────────────────────────────────────┘     │
│                                                 │
│  ┌─ 交易员阶段 ─────────────────────────────┐     │
│  │ 🔒 均线策略 (未解锁)                      │     │
│  │ ...                                      │     │
│  └──────────────────────────────────────────┘     │
│                                                 │
└─────────────────────────────────────────────────┘
```

### 9.2 任务执行页面

```
┌─────────────────────────────────────────────────┐
│  📝 第一次交易                                   │
│  难度: ★☆☆  |  奖励: $500 + 80经验               │
├─────────────────────────────────────────────────┤
│                                                 │
│  任务描述：                                       │
│  你决定试试期货交易，选择了模拟账户...             │
│                                                 │
│  ┌─────────────────────────────────────────┐     │
│  │ 场景内容...                              │     │
│  │ ...                                      │     │
│  │                                          │     │
│  │ [你的选择]                                │     │
│  │ ○ 满仓买入                               │     │
│  │ ○ 用 30% 资金试水                        │     │
│  │ ○ 先观察不操作                           │     │
│  └─────────────────────────────────────────┘     │
│                                                 │
│  ┌────────────────────┐ ┌──────────────────┐     │
│  │  💬 咨询NPC        │ │  📊 我的状态      │     │
│  └────────────────────┘ └──────────────────┘     │
│                                                 │
│              [ 提交答案 ]                         │
│                                                 │
└─────────────────────────────────────────────────┘
```

### 9.3 NPC 咨询弹窗

```
┌─────────────────────────────────────────────────┐
│  💬 NPC 咨询            [×]                      │
├─────────────────────────────────────────────────┤
│                                                 │
│  可用NPC:                                       │
│  ┌────────────────────────────────────────┐      │
│  │ 👴 老李 | 老交易员 | 信任度: 72%        │      │
│  │    "总体可靠"                           │      │
│  └────────────────────────────────────────┘      │
│  ┌────────────────────────────────────────┐      │
│  │ 👦 小明 | 同龄散户 | 信任度: 45%        │      │
│  │    "需要自行判断"                        │      │
│  └────────────────────────────────────────┘      │
│                                                 │
│  ┌─────────────────────────────────────────┐     │
│  │ 老李说：                                 │     │
│  │ "新手先拿小资金试试水，感受下市场的       │     │
│  │ 波动，别一上来就重仓。"                   │     │
│  └─────────────────────────────────────────┘     │
│                                                 │
└─────────────────────────────────────────────────┘
```

### 9.4 结果反馈页面

```
┌─────────────────────────────────────────────────┐
│  ✓ 任务完成！                                    │
├─────────────────────────────────────────────────┤
│                                                 │
│  评分: B (82分)                                  │
│                                                 │
│  奖励:                                           │
│    💰 资金: +$425 (原价$500, 踩坑扣减$75)        │
│    📈 经验: +64 (原价80, 踩坑影响)               │
│    ⭐ 技能点: +10                               │
│                                                 │
│  ┌─────────────────────────────────────────┐     │
│  │ ⚠️ 踩坑反馈                             │     │
│  │                                          │     │
│  │ • 满仓梭哈: 你的仓位过大，如果市场        │     │
│  │   反向波动，损失会成倍放大。              │     │
│  │   → 建议: 单次交易不超过总资金的30%       │     │
│  └─────────────────────────────────────────┘     │
│                                                 │
│  解锁下一个任务: 了解期货品种                     │
│                                                 │
│              [ 继续 ]                            │
│                                                 │
└─────────────────────────────────────────────────┘
```

### 9.5 踩坑统计面板

```
┌─────────────────────────────────────────────────┐
│  📊 踩坑记录               [×]                   │
├─────────────────────────────────────────────────┤
│                                                 │
│  总踩坑: 12次  |  成功规避: 5次  |  规避率: 42%   │
│                                                 │
│  心理状态: 😰 FOMO (强度: 60%)                   │
│                                                 │
│  最近踩坑:                                       │
│  ┌────────────────────────────────────────┐      │
│  │ 🔴 满仓梭哈 (quest_3)                  │      │
│  │    2026-04-08 15:30                    │      │
│  └────────────────────────────────────────┘      │
│  ┌────────────────────────────────────────┐      │
│  │ 🟢 杠杆控制 (quest_3)                  │      │
│  │    成功规避! 2026-04-08 15:30          │      │
│  └────────────────────────────────────────┘      │
│  ┌────────────────────────────────────────┐      │
│  │ 🔴 追涨杀跌 (quest_2)                  │      │
│  │    2026-04-07 10:15                    │      │
│  └────────────────────────────────────────┘      │
│                                                 │
│  NPC信任度:                                     │
│  老李 ████████████░░░ 72%                       │
│  小明 ████████░░░░░░░ 45%                       │
│                                                 │
└─────────────────────────────────────────────────┘
```

---

## 十、后续开发计划

### Phase 1: 基础整合（当前已完成）
- [x] 坑位引擎服务 (pitfall-engine.js)
- [x] 数据文件 (pitfalls.json, npcs.json, market-events.json)
- [x] API 路由修复 (route ordering fix)
- [x] 心理状态系统
- [x] 信任分数系统

### Phase 2: 前端 UI
- [ ] 任务列表页面（显示坑位统计）
- [ ] NPC 咨询弹窗
- [ ] 踩坑统计面板
- [ ] 心理状态可视化

### Phase 3: AI NPC 对话
- [ ] DeepSeek API 接入
- [ ] NPC 人格化 prompt 模板
- [ ] 对话上下文管理
- [ ] 信任分数动态影响 AI 回复

### Phase 4: 市场事件增强
- [ ] 实时市场事件推送（WebSocket）
- [ ] 市场事件与任务内容的动态结合
- [ ] 黑天鹅事件的特效和动画

### Phase 5: 数据分析与个性化
- [ ] 玩家行为分析报告
- [ ] 根据踩坑历史动态调整坑位难度
- [ ] 个性化学习路径推荐

---

## 十一、关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 坑位数据存储 | User.pitfallHistory (JSON) | 轻量、无需额外表 |
| 坑位评估时机 | 提交时批量评估 | 减少数据库写入频率 |
| NPC 建议生成 | 预生成文案 + 随机 | 简单、可控、无需 API 调用 |
| 心理状态更新 | 提交时触发 | 与奖励结算同步 |
| 市场事件概率 | 固定概率 + 阶段过滤 | 可控的随机性 |
| 解锁链 | 单前置任务 | 简单线性流程 |

---

*文档版本: v1.0 | 最后更新: 2026-04-10*
