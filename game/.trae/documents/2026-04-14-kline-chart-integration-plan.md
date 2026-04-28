# 实时 K 线图表集成与多周期聚合详细技术实现方案

## 1. 摘要 (Summary)
本项目旨在为游戏中的交易大厅引入专业的 K 线图表功能。通过集成 Lightweight Charts，并在后端实现基础 1m K 线的动态多周期（5m, 15m, 1h, 1d）聚合，结合现有的 SSE 行情流推送，实现实时跳动的沉浸式行情看板体验。

## 2. 当前状态分析 (Current State Analysis)
- **后端**：`Kline` 表存储了 1m 粒度的历史行情，`/api/market/klines/:code` 接口直接返回 1m 数据，不支持多周期聚合。`/api/market/stream` 提供了基于 SSE 的实时报价推送。
- **前端**：`MarketDashboard` 组件当前为一个简单的侧边栏（SidePanel），仅展示订阅品种的最新价格和涨跌幅，没有图表展示能力。未引入任何外部图表库。

## 3. 具体修改方案 (Proposed Changes)

### 3.1 前端引入 Lightweight Charts
- **文件**：`public/game.html`
- **修改内容**：在 `<script src="js/api.js"></script>` 之前插入 Lightweight Charts 的 CDN 链接。
  ```html
  <script src="https://unpkg.com/lightweight-charts/dist/lightweight-charts.standalone.production.js"></script>
  ```

### 3.2 后端实现多周期 K 线聚合接口
- **文件**：`server/routes/market.js`
- **修改内容**：
  1. 改造 `router.get('/klines/:code')` 接口，增加 `period` 查询参数（支持 `1m`, `5m`, `15m`, `1h`, `1d`）。
  2. 定义周期对应的时间乘数（如 `5m` 对应 `limit * 5` 的 1m 数据获取量）。
  3. 实现 `getBucketTime(timestamp, period)` 辅助函数，按目标周期对时间戳进行向下取整。
  4. 实现内存聚合逻辑：遍历查询出的 1m K 线数组，按 Bucket Time 分组，计算每组的 `Open`（最早）、`High`（最大）、`Low`（最小）、`Close`（最晚）和 `Volume`（累加）。
  5. 返回聚合后的 K 线数组。

### 3.3 重构前端行情看板组件 (Market Dashboard)
- **文件**：`public/js/components/market-dashboard.js`
- **修改内容**：
  1. **布局改造**：将原本单列的侧边栏改为宽屏（例如 `width: 800px`）双栏布局。左侧为品种列表（Watchlist），右侧为主图表区（Chart Area）和周期切换工具栏（Toolbar）。
  2. **图表初始化**：在用户点击左侧品种时，调用 `LightweightCharts.createChart` 初始化图表，配置暗色主题（Dark Theme），并创建 CandlestickSeries 和 HistogramSeries（成交量副图）。
  3. **历史数据加载**：新增 `loadChartData(code, period)` 方法，调用后端的多周期聚合 API，将时间戳转换为秒级 Unix 时间戳，并调用 `setData` 渲染历史 K 线。
  4. **实时 K 线跳动 (Tick to Kline)**：
     - 在组件内部维护 `lastCandle` 状态。
     - 监听 SSE 传来的 `quote` 事件。当推送的 `quote.code` 与当前图表展示的 `code` 一致时，计算该报价对应的时间桶。
     - 若属于同一个时间桶，则更新 `lastCandle` 的 `high`, `low`, `close`；若属于新的时间桶，则基于该报价生成新的 K 线节点。
     - 调用 `candleSeries.update(lastCandle)` 实现图表的实时跳动。
  5. **内存管理**：在 `hide()` 方法或切换品种时，调用 `chart.remove()` 销毁旧实例，防止 Canvas 内存泄漏。

## 4. 假设与决策 (Assumptions & Decisions)
- **决策 1**：由于数据量不大且只作模拟展示，不在数据库层面额外建立 5m、15m 等多周期表，而是采用接口层实时内存聚合，降低维护成本。
- **决策 2**：SSE 推送的 `quote` 仅包含当前最新价格，前端需要自行维护最新一根 K 线的 `high` 和 `low` 极值，确保实时图表形态正确。
- **决策 3**：引入外部 CDN 作为图表库依赖。假设用户的网络环境可以正常访问 `unpkg.com`。

## 5. 验证步骤 (Verification steps)
1. 启动服务并进入游戏，打开交易大厅，点击“行情大屏”。
2. 确认弹出的看板分为左右两栏，左侧为行情列表，右侧成功渲染出所选品种的 K 线图。
3. 点击顶部工具栏的 `5m`, `15m`, `1h` 等按钮，确认图表重绘且 K 线数量、形态符合预期。
4. 观察图表最后一根 K 线，确认它会随着后台行情的刷新而实时变动（跳动）。
5. 关闭看板并重新打开，确认无内存泄漏和重复渲染问题。