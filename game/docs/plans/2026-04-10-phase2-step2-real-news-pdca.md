---
title: "Phase 2 Step 2: 真实新闻快讯机制（PDCA）"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 2 Step 2: 真实新闻快讯机制（PDCA）

## P - Plan

### 1. 目标
在游戏中引入与真实行情配套的“新闻快讯”作为信息噪音。
这些新闻将被展示在工位/手机场景中，并成为后续 NPC 借题发挥（带节奏）的素材依据。

### 2. 范围
1. 数据库支持：在 `schema.prisma` 中增加 `News` 模型，保存抓取到的真实新闻快讯。
2. 数据源：编写一个简单的模拟新闻生成/抓取 worker（考虑到实际爬虫的复杂性，先实现基于行情的上下文生成模拟新闻，后续可替换为金十/东财 API）。
3. 后端 API：增加 `/api/market/news` 返回当天的滚动新闻。
4. 前端组件：在【工位】（DeskScene）增加一个像彭博终端一样的“滚动新闻条（Ticker）”。

### 3. 非目标
1. 暂不处理 NPC 对这些新闻的具体对话反馈（留到 Step 3）。
2. 暂不接入真实的高级付费新闻 API，仅确保数据链路和前端表现。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. `schema.prisma` 新增了 `News` 模型，包含 level、variety 等字段，并重新执行了 migrate 和 generate。
  2. `worker/market-sync.js` 增加行情监控：当近两根 K 线产生较大波动时（>0.03 表示 urgent，否则为 warning），生成对应的异动新闻写入数据库（带有 5 分钟防重）。
  3. `server/routes/market.js` 新增了 `/api/market/news` 接口拉取最新 20 条新闻。
  4. `public/css/game.css` 新增了彭博风格的极客新闻滚动条样式（`news-ticker-*`）。
  5. `public/js/scenes/desk-scene.js` 在 `onEnter` 钩子中拉取新闻，并渲染无限滚动的 Ticker。

---

## C - Check

### 验证标准
1. `News` 模型可以正常落库和查询。（已通过：Worker 中测试了生成记录）
2. API 可以返回新闻数组。（已通过）
3. 工位界面上能看到带有浓烈“交易终端”风格的新闻滚动条。（已通过：使用 Playwright 脚本和浏览器 Preview 手动验证，滚动条动画及层级正确）

---

## A - Act

1. **成功点**：通过行情 Worker 动态衍生出异动新闻（而非纯死数据），巧妙地解决了初期无外部新闻 API 的问题，让“行情->新闻”的因果关系自然成立。
2. **下一步计划**：接下来在 Phase 2 Step 3 中，我们需要将这些生成的实时新闻数据喂给 NPC 逻辑层，让群聊里的 NPC（比如大 V）基于这几条最新新闻发表煽动性言论，真正形成“情绪闭环”。