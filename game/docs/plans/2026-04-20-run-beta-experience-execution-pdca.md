---
title: "Run Beta：体验强化执行 PDCA（流派前置 / 诱惑 / 冲击 / 长期欲望 / 情绪反馈）"
date: "2026-04-20"
status: "Planned"
owner: "SOLO"
---

# Run Beta：体验强化执行 PDCA

设计基线：[2026-04-20-run-beta-experience-actions.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/design/2026-04-20-run-beta-experience-actions.md)  
需求基线：[HANDOVER_BOARD.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/process/HANDOVER_BOARD.md)（line 5） + [2026-04-19-run-beta-spec.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/design/2026-04-19-run-beta-spec.md)（line 1）

---

## P（Plan）

### P0. 门禁与自洽测试（必须先稳）

- 目标：任何“入口被遮罩挡住/测试不自包含”的问题都能被 CI 拦住
- 动作：
  - UI smoke 断言覆盖：Run 入口可点、结算可点、面板无遗留过渡态
  - stabilization 支持 E2E_BASE_URL 并忽略静态资源噪音
  - GitHub Actions full gate 覆盖 quick/alpha/beta + guest/trading
- 验收：
  - `npm run ci:quick` PASS
  - `npm run ci:run-alpha` PASS
  - `npm run ci:run-beta` PASS（含 `test:run-ui-smoke` + `test:stabilization`）

### P1. 第 1 周：流派前置身份（先做“选打法 -> 被验证”）

- 交付物（玩家可见）：
  - 开局“今日打法建议”
  - 第 1 关结束后的“定型确认”
  - 面板常驻“当前打法（奖励/禁忌/偏离风险）”
  - 每关结算“你守住了吗”
- 验收：
  - UI smoke 增加断言：存在打法建议区、定型确认区、常驻打法区
  - 玩家在第 2 关前能复述：我这局打什么 + 1 条禁忌/奖励项

### P2. 第 2 周：诱惑关（做出“真的会心动”的选择）

- 交付物：
  - 5 个流派专属诱惑模板
  - 诱惑的外部声音来源（至少 2 种）
  - 诱惑复盘固定点名动机（贪/急/手痒/想证明）
- 验收：
  - 新增 E2E：诱惑关复盘必须出现“心动动机”关键词

### P3. 第 3 周：冲击关（做出“事故感”）

- 交付物：
  - 波动事故 + 心理事故先落地
  - 显性事故提示条（可见）
  - 决策分叉（保命 vs 扛）
- 验收：
  - 新增 E2E：冲击关 runtimeSummary 必须包含事故标记 + UI 可见提示

### P4. 第 4 周：长期欲望（把“统计”变“差一点就升级”）

- 交付物：
  - mastery 下一档提示
  - 流派称号（身份奖励）接到 profile/run 结算/周目标
  - 周目标训练主题化
  - 档案突出身份字段（招牌/最稳/败因/分布）
- 验收：
  - Profile E2E 校验：字段齐全且文案结构存在

### P5. 第 5 周：情绪反馈（即时越线/即时爽感/收官情绪/纠错钩子）

- 交付物：
  - 越线即时提示（至少 3 个高频触发点）
  - 正反馈提示（至少 2 个关键动作）
  - 收官关情绪句
  - 失败纠错钩子
- 验收：
  - UI smoke / E2E 增加断言：收官结算出现“守住/没守住”情绪句

---

## D（Do）

按 P0 → P1 → P2 → P3 → P4 → P5 逐项实现；每一项合并前必须完成对应验收用例并纳入门禁。

---

## C（Check）

每批次落地后跑：

- `npm run ci:quick`
- `npm run ci:run-alpha`
- `npm run ci:run-beta`

并且在本地手动走一局 Run，确认：

- 第 1 关前玩家能看到“今日打法建议”
- 第 1 关后玩家能看到“定型确认”
- 面板常驻“当前打法”
- 每关结算出现“守住了吗”

---

## A（Act）

复盘方式：

- 把每次改动对应的“玩家体感变化”记录到设计稿末尾的“变更记录”
- 发现玩家无法复述打法或不愿意再开一局时，优先调整文案与触发时机，而不是继续扩系统

