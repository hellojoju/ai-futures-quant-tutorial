/**
 * 行情数据同步 Worker (已废弃)
 * 
 * ⚠️ 注意：为了解决 K 线双轨制和价格覆写冲突，此 Worker 的全部逻辑
 * （包括 T0 篡改、爆仓风控、新闻抓取、NPC更新）
 * 已经完全合并到主服务 server/services/market-feed.js 中！
 */

console.log('🚀 [Legacy] 独立行情同步 Worker 已废弃，功能已完全合并至 market-feed.js');

// 保持一个空轮询避免进程退出报错
setInterval(() => {}, 1000 * 60 * 60);
