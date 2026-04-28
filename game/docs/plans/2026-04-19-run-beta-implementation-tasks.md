---
title: "Run Beta：实现任务单（5流派 + 4关固定节奏 + 三层长期目标）"
date: "2026-04-19"
status: "Planned"
owner: "SOLO"
---

# Run Beta：实现任务单（5流派 + 4关固定节奏 + 三层长期目标）

基于规格：[2026-04-19-run-beta-spec.md](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/docs/design/2026-04-19-run-beta-spec.md)

目标：把“选打法、被诱惑、能守住”的体验落到可运行的内容与逻辑，并保持后端权威与可回放。

---

## 0. 总体落点（要改哪些文件）

- 内容源（配置）
  - 卡牌：[cards.json](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/data/cards.json)
  - 合同/事件：[contracts.json](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/data/contracts.json)
- 运行时引擎（抽取/评分/复盘/推荐）
  - [run-engine.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/run-engine.js)
  - [run-context.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/run-context.js)
- API（节奏/结算/目标/档案）
  - [run.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/run.js)
- 前端（入口/展示）
  - 工位概览：[desk-scene.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/public/js/scenes/desk-scene.js)
  - Run 面板：[run-panel.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/public/js/components/run-panel.js)
- 测试门禁（新增 Beta 方向用例）
  - 现有门禁集合：[ci-run-alpha.sh](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/scripts/ci-run-alpha.sh)

---

## 1. 流派落地（5 个玩家一眼能认出来的打法）

### 1.1 统一定义：风格标签与判定输出

**新增统一枚举（服务端约定）**
- `styleId`：`discipline | trend | precision | volatility | recovery`
- 每次 attempt.finish 生成并落库：
  - `runtimeSummary.style`：`{ styleId, styleScores, styleEvidence, failureTag, nextHook }`
- 每次 run.finish 汇总并落库：
  - `run.summary.style`：`{ primaryStyleId, distribution, failureTagTop, nextHook }`

**实现点**
- `run-engine.js`
  - 新增 `computeStyleScores({ template, explain, cards, runtimeSummary })`
  - 新增 `pickPrimaryStyle({ styleScores })`
  - 新增 `pickFailureTag({ explain, violations, runtimeSummary })`
  - 新增 `pickNextHook({ primaryStyleId, failureTag })`
- `run.js`
  - attempt.finish：把 `computeStyleScores/pickFailureTag/pickNextHook` 写入 `runtimeSummary.style`
  - run.finish：把 style 分布与主败因写入 `run.summary.style`

### 1.2 卡牌：补齐 3 张“流派硬规则卡”

**新增卡牌（cards.json）**
- `mod_trend_confirm`（趋势确认）
  - 行为层：趋势确认前开仓要么禁止、要么强扣执行分（Beta 建议先“扣分 + 明确复盘”）
- `mod_one_shot`（只做一枪）
  - 行为层：单关交易数超过 2 触发重罚（execution/buildFit），并打上失败标签 `overtrade`
- `mod_patience_reward`（耐心奖励）
  - 评分层：低频达标并完成目标时 buildFit 额外加分

**接线位置**
- 交易入口强约束/运行时事件： [trading.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/trading.js)
- attempt 结算评分与 buildFit： [run-engine.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/run-engine.js)

### 1.3 评分倾向：把“允许/鼓励/惩罚”写进 computeAttemptResult()

**需要在评分里明确出现的 5 条硬差异**
- 守纪风控：未设止损/违规 => 风险分与 buildFit 明显下降；低杠杆/少交易 => buildFit 上升
- 趋势跟随：逆势开仓/反手 => execution/buildFit 下降；顺势占比高 => buildFit 上升
- 低频狙击：交易数 >2 => execution/buildFit 重罚；交易数低且完成目标 => buildFit 上升
- 波动防御：波动事件窗口高杠杆 => risk 重罚；波动高时减仓/降杠杆 => risk/buildFit 上升
- 恢复应急：连亏后仍开仓 => execution/buildFit 下降；触发冷静期后“只减仓/平仓”仍过关 => buildFit 上升

**实现点**
- `run-engine.js`：在 `computeAttemptResult()` 内把 buildFit 从“仅卡牌存在”升级为“卡牌 + 行为证据”
  - 输入证据优先用服务端重建的 explain/runtimeSummary（避免客户端伪造）

### 1.4 复盘话术：每个流派一套“像玩家语言”的三句

**实现点**
- `run-engine.js`：`generatePostmortem()` 按 `styleId + failureTag` 选择话术
  - 第一句：点破本局的“做事方式”
  - 第二句：指出一个最关键的偏离点
  - 第三句：给下一局钩子（挑战句）+ 推荐卡（已存在推荐逻辑可复用）

---

## 2. 单局 4 关固定节奏（固定 3 次情绪转折）

### 2.1 合同模板新增：12 个标准合同 + 8 个事件节点

**contracts.json：新增字段**
- `stage`: `1 | 2 | 3 | 4`
- `drama`: `setup | temptation | shock | finale`
- `recommendedTags`: 必须能明确指向一个流派（至少 1 个强标签）

**内容落点**
- 12 个标准合同（CONTRACT）
  - stage=1（立打法）×3
  - stage=2（给诱惑）×3
  - stage=4（毕业考）×3
  - stage=3（给冲击但仍交易合同）×3（可选，和 EVENT 节点互补）
- 8 个事件节点（EVENT）
  - stage=3 固定触发 1 个（Beta 先固定 1 次）

### 2.2 next-contract：按 stage 固定抽取池

**目标行为**
- 第 1 关：只从 `stage=1 & kind=CONTRACT` 池抽
- 第 2 关：只从 `stage=2 & kind=CONTRACT` 池抽
- 第 3 关：只从 `stage=3 & kind=EVENT` 池抽（固定出现 1 次事件）
- 第 4 关：只从 `stage=4 & kind=CONTRACT` 池抽

**实现点**
- `run.js`：`GET /api/run/:runId/next-contract`
  - `progress.completedAttempts` 映射为 `stage = completedAttempts + 1`
  - 把 `kind` 的判定从“每 2 关一个 EVENT”改为“stage=3 固定 EVENT”
- `run-engine.js`：扩展 `getRandomTemplate()` 支持 `stage` / `drama` 过滤

### 2.3 第 2 关诱惑：必须“看起来很香但破坏 build”

**最小实现方式（Beta）**
- 合同本身在 UI 上给出“更高收益目标/更宽松提示”，但评分/失败标签会在结算时明确指出“你偏离了你的流派”
- 通过 `recommendedTags` 和评分倾向，让“去追诱惑”真实损害 buildFit/execution/risk

---

## 3. 长期目标：短期再开一局 / 中期冲纪录 / 长期练流派

### 3.1 短期：局后推荐（打法 + 卡）+ 主败因标签 + 下局挑战钩子

**实现点**
- `run-engine.js`
  - `generateRunSummary()` 输出：`failureTagTop`、`recommendedStyleId`、`nextHook`、`recommendedCardIds/names`
- `run.js`
  - run.finish：强制写入 `run.summary`（已权威化），并保证字段可被前端展示
- `run-panel.js`
  - Run 结束后的 subtitle/summary 展示：`主败因 + 下局钩子 + 推荐打法`

### 3.2 中期：12 个目标（6 日 + 6 周）+ 连续纪录

**最小改造原则**
- 目标不做“永久数值奖励”，只做“想再开一局/想冲纪录”的驱动力
- 日/周目标先全部由后端“按历史数据计算”，不引入复杂任务系统

**实现点**
- `run.js`
  - 现有：`GET /api/run/daily-goals`
  - 新增：`GET /api/run/weekly-goals`
  - 两者都返回：
    - `goals[]`: `{ id, title, description, completed, progress }`
    - `summary`: `{ runsToday/runsWeek, streakNoViolation, streakNoLiquidation, streakA, streakLowFreq }`
- 数据口径（Beta 建议）
  - `style` 相关目标：基于 `run.summary.style.primaryStyleId` 与 `distribution` 计算
  - `低频` 目标：基于 `attempt.scoreBreakdown.explain.trades` 的阈值
  - `恢复` 目标：基于 `runtimeSummary.style.failureTag` 或 `runtimeSummary.breathLossStreak` 等证据

### 3.3 长期：职业档案页 + 流派熟练度 + 阶段考试

**A. 职业档案页**
- 新增 API：`GET /api/run/profile`
  - `bestWeekStability`
  - `bestNoViolationStreak`
  - `bestNoLiquidationStreak`
  - `styleDistributionLast10`
  - `mistakeTop`（failureTag 统计）
  - `bestFinale`（第 4 关表现最好的 attempt）
- 前端入口（Beta 最小）
  - 工位卡片增加“职业档案”按钮
  - 以 overlay 的形式展示（复用现有 RunPanel/Postmortem 面板风格）

**B. 流派熟练度（Lv1-Lv5）**
- 存储建议：复用 `UserProgress.questProgress` 的 JSON（新字段 `styleMastery`），避免立刻加新表
- 更新时机：run.finish 后按本局 `primaryStyleId + 风格任务完成情况` 增加熟练度进度
- 奖励：仅头衔/徽章/复盘语气变化/合同偏好解锁（不加永久数值）

**C. 阶段考试（4 个）**
- 存储建议：同样进 `UserProgress` 的 `careerExams`
- 判定时机：run.finish 后判断条件并更新
- 展示：职业档案页显示已通过/未通过与下一步建议

---

## 4. 测试与门禁（Beta 必须补的“体验护栏”）

### 4.1 新增 E2E（建议新增 `ci:run-beta`）

- `test:run-beta-structure`：4 关顺序固定（1 setup / 2 temptation / 3 shock EVENT / 4 finale）
- `test:run-beta-style`：拿到指定卡后，postmortem 三句必须出现对应流派语气 + failureTag + nextHook
- `test:run-weekly-goals`：周目标结构与口径正确
- `test:run-profile`：职业档案字段齐全、统计口径稳定

### 4.2 回归要求

- `npm run ci:run-alpha` 必须保持 PASS
- 任何新增规则都必须走“服务端权威”（不得引入客户端可伪造评分证据）

