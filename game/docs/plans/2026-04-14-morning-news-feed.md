---
title: "每日晨间新闻抓取与个性化智能推送 (Morning News & Personalized Feed)"
date: "2026-04-14"
status: "Completed"
owner: "Codex"
---

# 晨间新闻与智能推送开发报告

为了保证游戏内新闻的实时性以及提升玩家“获取线索”的沉浸体验，系统现已全面升级了基于玩家画像的智能新闻推送体系。

## 1. 核心需求分析

- **定时集中获取**：系统此前仅支持每分钟轮询单条突发新闻，缺乏开盘前（早晨）对宏观经济和隔夜市场的批量资讯摄取能力。
- **个性化任务分发**：当玩家在执行如“做多螺纹钢”或“收集铁矿石情报”等考核任务时，如果能针对性地把钢矿类新闻推送到他们的屏幕前，能极大地提升策略交易的真实感。

## 2. 实施方案与技术实现

### A. 晨间批量新闻抓取引擎 (Morning News Fetcher)
在 [news-fetcher.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/services/news-fetcher.js) 中新增了 `fetchMorningNewsBatch` 方法：
- **数据源扩展**：请求新浪财经 24 小时滚动资讯 API，并扩大 `num=20` 批量拉取最新的宏观和财经快讯。
- **大模型智能打标**：对每一条新闻循环调用 DeepSeek LLM，分析并提取该新闻关联的期货品种（如 `RB0`, `I0`, `AU0` 等），同时判断该新闻是否属于对盘面有重大影响的情报。
- **分级存库**：将高价值新闻存为 `T0` 级别（标记为“晨报重要资讯”），普通新闻存为 `T2` 级别。

### B. 定时任务调度配置 (Cron Job)
在行情同步调度中心 [market-sync.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/worker/market-sync.js) 中，引入了针对亚洲时区的晨间独立定时任务：
```javascript
// 每天早上 8:00 定时抓取晨间批量新闻
cron.schedule('0 8 * * *', async () => {
  console.log('🌅 [晨间任务] 开始批量抓取宏观及隔夜新闻...');
  await fetchMorningNewsBatch();
}, { timezone: "Asia/Shanghai" });
```
这保证了玩家每天早晨 9:00 开盘前登录游戏时，系统数据库里已经储备了足够多且热乎的新闻弹药。

### C. 结合用户画像的千人千面分发 API (Personalized Feed)
对公开新闻接口 [market.js](file:///Users/jieson/Documents/ai-futures-quant-tutorial/game/server/routes/market.js) 中的 `GET /api/market/news` 进行了大幅重构：
1. **画像提取**：当玩家调用该接口时，系统会实时查询其 `Task`（正在进行的任务）以及 `Position`（当前的真实多空持仓）。
2. **关键词匹配**：提取出玩家关心的品种（例如任务要求操作“铁矿石”，或者持仓里有“黄金”），转化为 `RB0`, `I0`, `AU0` 等底层合约代码。
3. **相关性提权排序**：从数据库最新 40 条新闻中，判断其所属 `variety` 是否在玩家的关注列表内。命中的新闻将被打上 `isRelevant: true` 标记，并在返回给前端时**强行置顶排序**。

## 3. 结论与预期效果

经过这番改造，当系统在每天 8:00 自动抓取完隔夜的宏观新闻后，两名不同的玩家同时登录游戏，看到的工位下方滚动条将是截然不同的：
- **玩家 A（主攻黑色系建材）**：他将优先看到关于“房地产刺激政策”、“钢厂减产限产”等螺纹钢和铁矿石强相关的资讯。
- **玩家 B（持有黄金多头仓位）**：他将优先看到“美联储隔夜决议”、“非农数据”等贵金属相关快讯。

这种高度结合任务进度与真金白银持仓的“信息喂饭”机制，将极大拉升玩家做出策略决策的乐趣。