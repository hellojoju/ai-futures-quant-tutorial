const { EventEmitter } = require('events');
const http = require('http');
const cron = require('node-cron');
const prisma = require('../utils/prisma');
const { evaluatePositionsForCode } = require('./risk-engine');
const { updateNpcPositions } = require('./ai-npc');
const { fetchRealNews, fetchMorningNewsBatch } = require('./news-fetcher');

const VARIETIES = [
  { code: 'RB0', name: '螺纹钢主力' },
  { code: 'HC0', name: '热轧卷板主力' },
  { code: 'I0', name: '铁矿石主力' },
  { code: 'J0', name: '焦炭主力' },
  { code: 'JM0', name: '焦煤主力' },
  { code: 'CU0', name: '铜主力' },
  { code: 'AL0', name: '铝主力' },
  { code: 'ZN0', name: '锌主力' },
  { code: 'AU0', name: '黄金主力' },
  { code: 'AG0', name: '白银主力' }
];

class MarketFeed extends EventEmitter {
  constructor() {
    super();
    this.started = false;
    this.interval = null;
    this.intervalMs = 2000;
    this.codes = VARIETIES.map(v => v.code);
    this.latestByCode = new Map();
  }

  start(options = {}) {
    if (this.started) return;
    this.started = true;
    this.intervalMs = Number(options.intervalMs || 2000);
    if (Array.isArray(options.codes) && options.codes.length > 0) {
      this.codes = options.codes.slice();
    }

    // 启动高频行情刷新
    this.refresh().catch(() => {});
    this.interval = setInterval(() => {
      this.refresh().catch(() => {});
    }, this.intervalMs);

    // 启动原 Worker 中的后台定时任务
    this.setupCronJobs();
  }

  stop() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.started = false;
  }

  setupCronJobs() {
    // 每分钟执行后台辅助任务
    cron.schedule('* * * * *', async () => {
      await this.detectMarketEvents();
      await this.generateRandomIntel();
      await fetchRealNews();
    });

    // 每天早上 8:00 定时抓取晨间批量新闻
    cron.schedule('0 8 * * *', async () => {
      console.log('🌅 [晨间任务] 开始批量抓取宏观及隔夜新闻...');
      await fetchMorningNewsBatch();
    }, {
      timezone: "Asia/Shanghai"
    });
  }

  getQuote(code) {
    return this.latestByCode.get(code) || null;
  }

  getSnapshot(codes) {
    const list = [];
    const useCodes = Array.isArray(codes) && codes.length > 0 ? codes : this.codes;
    useCodes.forEach((code) => {
      const q = this.latestByCode.get(code);
      if (q) list.push(q);
    });
    return list;
  }

  async refresh() {
    const now = new Date();
    const minuteKey = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
    
    // 使用批量查询优化，将 10 个品种合并为 1 次 HTTP 请求
    const quotes = await this.fetchQuotesBatch(this.codes.slice());
    if (!quotes || quotes.length === 0) return;

    for (const quote of quotes) {
      const code = quote.code;
      const prev = this.latestByCode.get(code);

      // 1. T0 情报篡改逻辑 (统一在主服务中处理)
      const activeIntel = await prisma.news.findFirst({
        where: { variety: code, tier: 'T0', releaseAt: { gt: now } }
      });

      let modifiedClose = quote.close;
      if (activeIntel) {
        const bias = activeIntel.title.includes('看涨') ? 1.002 : 0.998; // 0.2% 篡改偏差
        modifiedClose = quote.close * bias;
      }
      
      const modifiedHigh = Math.max(quote.high, modifiedClose);
      const modifiedLow = Math.min(quote.low, modifiedClose);

      // 2. 数据库持久化：写入被篡改后的价格
      try {
        await prisma.kline.upsert({
          where: {
            code_timestamp: { code, timestamp: minuteKey }
          },
          create: {
            code, open: quote.open, high: modifiedHigh, low: modifiedLow,
            close: modifiedClose, volume: quote.volume, timestamp: minuteKey
          },
          update: {
            open: quote.open, high: Math.max(prev ? prev.high : quote.high, modifiedHigh), low: Math.min(prev ? prev.low : quote.low, modifiedLow),
            close: modifiedClose, volume: quote.volume
          }
        });
      } catch (e) {}

      // 3. 撮合与风控：挂单成交、NPC仓位、玩家爆仓均基于篡改后的 modifiedClose 进行！
      try {
        updateNpcPositions(code, modifiedClose);
        const result = await evaluatePositionsForCode(code, modifiedClose);
        if (result && result.liquidated > 0) {
          console.log(`⚠️ [风控] ${code}: 触发爆仓 ${result.liquidated} 笔 (基于结算价 ${modifiedClose.toFixed(2)})`);
        }
      } catch (e) {
        console.error(`风控评估 ${code} 失败:`, e.message);
      }

      // 4. 准备发射给前端的数据，确保前端看到的流也是篡改后的
      const next = {
        code, open: quote.open, high: modifiedHigh, low: modifiedLow,
        close: modifiedClose, volume: quote.volume, timestamp: minuteKey
      };

      const changed = !prev
        || new Date(prev.timestamp).getTime() !== minuteKey.getTime()
        || prev.close !== next.close
        || prev.volume !== next.volume;

      this.latestByCode.set(code, next);

      // SSE 流广播
      if (changed) {
        this.emit('quote', { ...next, serverTime: now });
      }
    }
  }

  fetchQuotesBatch(codes) {
    return new Promise((resolve) => {
      // 拼接查询字符串如: nf_rb0,nf_hc0...
      const queryStr = codes.map(c => `nf_${String(c).toLowerCase()}`).join(',');
      const url = `http://hq.sinajs.cn/list=${queryStr}`;
      
      const req = http.get(url, {
        headers: { 'Referer': 'https://finance.sina.com.cn' }
      }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const results = [];
            const lines = data.split('\n');
            for (const line of lines) {
              const match = line.match(/var hq_str_nf_([a-z0-9]+)="([^"]*)"/);
              if (match && match[2]) {
                const code = match[1].toUpperCase();
                const parts = match[2].split(',');
                if (parts.length >= 6) {
                  results.push({
                    code,
                    open: parseFloat(parts[2]) || 0,
                    high: parseFloat(parts[3]) || 0,
                    low: parseFloat(parts[4]) || 0,
                    close: parseFloat(parts[1]) || 0,
                    volume: parseFloat(parts[5]) || 0
                  });
                }
              }
            }
            resolve(results);
          } catch (_) { resolve(null); }
        });
      });
      req.on('error', () => resolve(null));
      req.setTimeout(5000, () => { req.destroy(); resolve(null); });
    });
  }

  async detectMarketEvents() {
    const threshold = 0.03; // 3% 涨跌幅
    try {
      const recentKlines = await prisma.kline.findMany({
        where: { timestamp: { gte: new Date(Date.now() - 3600000) } },
        orderBy: { timestamp: 'desc' }
      });

      const byCode = {};
      for (const kline of recentKlines) {
        if (!byCode[kline.code]) byCode[kline.code] = [];
        byCode[kline.code].push(kline);
      }

      for (const [code, klines] of Object.entries(byCode)) {
        if (klines.length >= 2 && klines[0].open > 0) {
          const change = (klines[0].close - klines[klines.length-1].open) / klines[klines.length-1].open;
          if (Math.abs(change) > threshold) {
            const varietyName = VARIETIES.find(v => v.code === code)?.name || code;
            const isUp = change > 0;
            const level = Math.abs(change) > 0.03 ? 'urgent' : 'warning';
            
            const recentNews = await prisma.news.findFirst({
              where: { variety: code, timestamp: { gte: new Date(Date.now() - 5 * 60 * 1000) } }
            });
            
            if (!recentNews) {
              const title = `${varietyName}出现异动，${isUp ? '急速拉升' : '大幅跳水'} ${(change * 100).toFixed(2)}%`;
              await prisma.news.create({
                data: {
                  title, content: `系统监测到${varietyName}在近期K线中波动幅度达到${(change * 100).toFixed(2)}%，请注意交易风险。`,
                  source: 'System Monitor', level, tier: 'T2', variety: code,
                  timestamp: new Date(), releaseAt: new Date()
                }
              });
              console.log(`已生成新闻记录: ${title}`);
            }
          }
        }
      }
    } catch (e) { console.error('检测市场事件失败:', e.message); }
  }

  async generateRandomIntel() {
    if (Math.random() > 0.05) return;
    const variety = VARIETIES[Math.floor(Math.random() * VARIETIES.length)];
    const isUp = Math.random() > 0.5;
    const level = Math.random() > 0.8 ? 'urgent' : 'warning';
    
    const title = `[内部消息] ${variety.name} ${isUp ? '看涨' : '看跌'}信号`;
    const releaseAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.news.create({
      data: {
        title, content: `据内部人士透露，${variety.name} 近期将有重大${isUp ? '利好' : '利空'}公布，预计将引起剧烈波动。`,
        source: 'Dark Web', level, tier: 'T0', variety: variety.code,
        timestamp: new Date(), releaseAt
      }
    });
    console.log(`[Intel] 生成了一条 T0 情报: ${title} (5分钟后公开)`);
  }
}

module.exports = new MarketFeed();
