/**
 * 市场数据 API
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const marketDayService = require('../services/market-day');
const { requireAuth } = require('../middleware/auth');
const marketFeed = require('../services/market-feed');

function getSessionUserId(req) {
  return req.session?.userId;
}

// 品种列表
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

// 模拟市场数据
const MARKET_DATA = {
  varieties: [
    { code: 'RB', name: '螺纹钢', exchange: 'SHFE', price: 3750, change: 1.2, volume: 1250000 },
    { code: 'I', name: '铁矿石', exchange: 'DCE', price: 825, change: -0.8, volume: 890000 },
    { code: 'CU', name: '铜', exchange: 'SHFE', price: 68500, change: 0.5, volume: 520000 },
    { code: 'AU', name: '黄金', exchange: 'SHFE', price: 485.5, change: 0.3, volume: 280000 },
    { code: 'M', name: '豆粕', exchange: 'DCE', price: 3150, change: -0.4, volume: 680000 },
    { code: 'P', name: '棕榈油', exchange: 'DCE', price: 7850, change: 0.9, volume: 420000 },
    { code: 'CF', name: '棉花', exchange: 'CZCE', price: 15800, change: -0.3, volume: 320000 },
    { code: 'SR', name: '白糖', exchange: 'CZCE', price: 6250, change: 0.6, volume: 380000 },
    { code: 'IF', name: '沪深300', exchange: 'CFFEX', price: 3850, change: 0.8, volume: 95000 },
    { code: 'IC', name: '中证500', exchange: 'CFFEX', price: 5680, change: 1.1, volume: 72000 }
  ],
  news: [
    { title: '螺纹钢库存下降，价格走强', time: Date.now() - 3600000, variety: 'RB' },
    { title: '铁矿石港口库存创新高', time: Date.now() - 7200000, variety: 'I' },
    { title: '美联储暗示降息，黄金走强', time: Date.now() - 10800000, variety: 'AU' },
    { title: '豆粕需求旺季到来', time: Date.now() - 14400000, variety: 'M' }
  ]
};

const LIBRARY_DATA = {
  contracts: [
    {
      code: 'RB',
      name: '螺纹钢',
      exchange: 'SHFE',
      contractSize: '10 吨/手',
      tickSize: '1 元/吨',
      limitMove: '上一交易日结算价 ±8%',
      session: '21:00-23:00, 09:00-10:15, 10:30-11:30, 13:30-15:00'
    },
    {
      code: 'I',
      name: '铁矿石',
      exchange: 'DCE',
      contractSize: '100 吨/手',
      tickSize: '0.5 元/吨',
      limitMove: '上一交易日结算价 ±11%',
      session: '21:00-23:00, 09:00-10:15, 10:30-11:30, 13:30-15:00'
    },
    {
      code: 'CU',
      name: '沪铜',
      exchange: 'SHFE',
      contractSize: '5 吨/手',
      tickSize: '10 元/吨',
      limitMove: '上一交易日结算价 ±7%',
      session: '21:00-01:00, 09:00-10:15, 10:30-11:30, 13:30-15:00'
    },
    {
      code: 'AU',
      name: '沪金',
      exchange: 'SHFE',
      contractSize: '1000 克/手',
      tickSize: '0.02 元/克',
      limitMove: '上一交易日结算价 ±6%',
      session: '21:00-02:30, 09:00-10:15, 10:30-11:30, 13:30-15:00'
    },
    {
      code: 'AL',
      name: '沪铝',
      exchange: 'SHFE',
      contractSize: '5 吨/手',
      tickSize: '5 元/吨',
      limitMove: '上一交易日结算价 ±7%',
      session: '21:00-01:00, 09:00-10:15, 10:30-11:30, 13:30-15:00'
    }
  ],
  fees: [
    { code: 'RB', open: '万分之1.2', close: '万分之1.2', closeToday: '万分之2.0', note: '日内频繁交易成本较高' },
    { code: 'I', open: '万分之1.0', close: '万分之1.0', closeToday: '万分之1.5', note: '波动大时注意滑点' },
    { code: 'CU', open: '万分之0.8', close: '万分之0.8', closeToday: '万分之1.2', note: '夜盘流动性相对更好' },
    { code: 'AU', open: '10 元/手', close: '10 元/手', closeToday: '10 元/手', note: '绝对手续费固定，适合计划化交易' },
    { code: 'AL', open: '3 元/手', close: '3 元/手', closeToday: '3 元/手', note: '窄幅震荡下手续费侵蚀明显' }
  ],
  risks: [
    {
      id: 'risk-night-gap',
      title: '隔夜跳空风险',
      level: 'high',
      scopes: ['all'],
      signal: '夜盘与外盘联动增强，次日易跳空',
      action: '隔夜仓位降至计划仓位 50% 以下，并预设保护止损'
    },
    {
      id: 'risk-fee-churn',
      title: '手续费磨损',
      level: 'medium',
      scopes: ['all'],
      signal: '短时间内频繁反手导致净值持续回撤',
      action: '限制日内交易次数，避免无计划追单'
    },
    {
      id: 'risk-liquidity-rb',
      title: '尾盘流动性分层',
      level: 'medium',
      scopes: ['RB', 'I'],
      signal: '盘口深度下降，市价单冲击成本上升',
      action: '优先限价单，减小单笔下单量'
    },
    {
      id: 'risk-macro-metal',
      title: '宏观数据脉冲',
      level: 'high',
      scopes: ['CU', 'AL', 'AU'],
      signal: '宏观数据公布窗口波动突然放大',
      action: '数据窗口前减仓，等待波动收敛后再决策'
    }
  ]
};

/**
 * GET /api/market - 获取市场概览
 */
router.get('/', async (req, res) => {
  // 先尝试从数据库获取真实数据
  try {
    const latestKlines = await prisma.kline.findMany({
      distinct: ['code'],
      orderBy: [
        { code: 'asc' },
        { timestamp: 'desc' }
      ]
    });

    if (latestKlines.length > 0) {
      const varieties = latestKlines.map((k) => ({
        code: k.code.replace('0', ''),
        name: VARIETIES.find(v => v.code === k.code)?.name || k.code,
        exchange: 'REAL',
        price: k.close,
        change: k.open > 0 ? ((k.close - k.open) / k.open * 100) : 0,
        volume: k.volume
      }));
      
      const realNews = await prisma.news.findMany({
        where: { releaseAt: { lte: new Date() } },
        orderBy: { timestamp: 'desc' },
        take: 10
      });
      
      const news = realNews.length > 0 ? realNews.map(n => ({
        title: n.title,
        time: n.timestamp.getTime(),
        variety: n.variety,
        level: n.level
      })) : MARKET_DATA.news;

      return res.json({
        updateTime: Date.now(),
        varieties: varieties.length > 0 ? varieties : MARKET_DATA.varieties,
        news: news,
        source: varieties.length > 0 ? 'real' : 'mock'
      });
    }
  } catch (e) {
    console.error('获取真实行情失败:', e.message);
  }

  // 降级到模拟数据
  const varieties = MARKET_DATA.varieties.map(v => ({
    ...v,
    price: v.price * (1 + (Math.random() - 0.5) * 0.02),
    change: v.change + (Math.random() - 0.5) * 0.5
  }));

  res.json({
    updateTime: Date.now(),
    varieties,
    news: MARKET_DATA.news,
    source: 'mock'
  });
});

function toKlineCode(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return '';
  if (c.endsWith('0')) return c;
  return `${c}0`;
}

/**
 * GET /api/market/day - 获取当日市场日概览（同用户同日稳定）
 */
router.get('/day', async (req, res) => {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ success: false, error: '请先登录' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, position: true }
    });
    if (!user) {
      return res.status(404).json({ success: false, error: '用户不存在' });
    }

    const data = marketDayService.buildMarketDay({
      userId: user.id,
      position: user.position || 'apprentice',
      now: new Date()
    });

    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('获取 marketDay 失败:', error);
    res.status(500).json({ success: false, error: '获取 marketDay 失败' });
  }
});

/**
 * GET /api/market/quotes/:code - 获取单个品种最新报价（优先真实数据）
 */
router.get('/quotes/:code', async (req, res) => {
  const code = toKlineCode(req.params.code);
  if (!code) return res.status(400).json({ success: false, error: 'code required' });

  try {
    const cached = marketFeed.getQuote(code);
    if (cached) {
      return res.json({
        success: true,
        data: {
          code,
          name: VARIETIES.find(v => v.code === code)?.name || code,
          open: cached.open,
          high: cached.high,
          low: cached.low,
          close: cached.close,
          volume: cached.volume,
          timestamp: cached.timestamp
        },
        source: 'cache'
      });
    }

    const kline = await prisma.kline.findFirst({
      where: { code },
      orderBy: { timestamp: 'desc' }
    });

    if (kline) {
      return res.json({
        success: true,
        data: {
          code,
          name: VARIETIES.find(v => v.code === code)?.name || code,
          open: kline.open,
          high: kline.high,
          low: kline.low,
          close: kline.close,
          volume: kline.volume,
          timestamp: kline.timestamp
        },
        source: 'real'
      });
    }
  } catch (e) {
    console.error('获取真实报价失败:', e.message);
  }

  res.json({ success: false, error: 'no data', source: 'mock' });
});

router.get('/stream', requireAuth, async (req, res) => {
  const codesParam = String(req.query.codes || '').trim();
  const codes = codesParam
    ? codesParam.split(',').map(s => s.trim()).filter(Boolean)
    : VARIETIES.map(v => v.code);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const enrich = (q) => ({
    ...q,
    name: VARIETIES.find(v => v.code === q.code)?.name || q.code
  });

  const snapshot = marketFeed.getSnapshot(codes).map(enrich);
  res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);

  const onQuote = (q) => {
    if (!codes.includes(q.code)) return;
    res.write(`event: quote\ndata: ${JSON.stringify(enrich(q))}\n\n`);
  };

  marketFeed.on('quote', onQuote);

  const pingTimer = setInterval(() => {
    res.write(`event: ping\ndata: {}\n\n`);
  }, 25000);

  req.on('close', () => {
    clearInterval(pingTimer);
    marketFeed.off('quote', onQuote);
  });
});

/**
 * GET /api/market/news - 获取独立滚动新闻 (已合并至下方的带鉴权和时间过滤的路由)
 */

function getBucketTime(timestamp, period) {
  const d = new Date(timestamp);
  const m = d.getMinutes();
  
  if (period === '5m') {
    d.setMinutes(Math.floor(m / 5) * 5, 0, 0);
  } else if (period === '15m') {
    d.setMinutes(Math.floor(m / 15) * 15, 0, 0);
  } else if (period === '1h') {
    d.setMinutes(0, 0, 0);
  } else if (period === '1d') {
    d.setHours(0, 0, 0, 0);
  } else {
    d.setSeconds(0, 0);
  }
  return d.getTime();
}

/**
 * GET /api/market/klines/:code - 获取单个品种最近K线（优先真实数据，支持多周期聚合）
 * query:
 * - limit: 返回条数（默认 60，最大 300）
 * - period: 周期（1m, 5m, 15m, 1h, 1d，默认 1m）
 */
router.get('/klines/:code', async (req, res) => {
  const code = toKlineCode(req.params.code);
  if (!code) return res.status(400).json({ success: false, error: 'code required' });

  const limit = Math.max(1, Math.min(300, Number(req.query.limit || 60)));
  const period = req.query.period || '1m';
  
  const periodMap = { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '1d': 1440 };
  const multiplier = periodMap[period] || 1;
  const fetchLimit = limit * multiplier;

  try {
    const klines = await prisma.kline.findMany({
      where: { code },
      orderBy: { timestamp: 'desc' },
      take: fetchLimit
    });

    if (klines.length > 0) {
      klines.reverse(); // 正序排列

      const aggregated = [];
      let currentBucket = null;

      for (const k of klines) {
        const bucketTime = getBucketTime(k.timestamp, period);
        
        if (!currentBucket || currentBucket.timestamp !== bucketTime) {
          if (currentBucket) aggregated.push(currentBucket);
          currentBucket = {
            timestamp: bucketTime,
            open: k.open,
            high: k.high,
            low: k.low,
            close: k.close,
            volume: k.volume
          };
        } else {
          currentBucket.high = Math.max(currentBucket.high, k.high);
          currentBucket.low = Math.min(currentBucket.low, k.low);
          currentBucket.close = k.close;
          currentBucket.volume += k.volume;
        }
      }
      if (currentBucket) aggregated.push(currentBucket);

      // 如果数据超出 limit，则截取最后 limit 条
      const finalData = aggregated.length > limit ? aggregated.slice(-limit) : aggregated;

      return res.json({
        success: true,
        data: {
          code,
          name: VARIETIES.find(v => v.code === code)?.name || code,
          period,
          klines: finalData
        },
        source: 'real'
      });
    }
  } catch (e) {
    console.error('获取真实K线失败:', e.message);
  }

  res.json({ success: false, error: 'no data', source: 'mock' });
});

/**
 * GET /api/market/library - 获取资料室检索信息
 * query:
 * - code: 品种代码（可选）
 */
router.get('/library', async (req, res) => {
  try {
    const code = String(req.query.code || '').trim().toUpperCase();

    const contracts = code
      ? LIBRARY_DATA.contracts.filter((item) => item.code === code)
      : LIBRARY_DATA.contracts;

    const fees = code
      ? LIBRARY_DATA.fees.filter((item) => item.code === code)
      : LIBRARY_DATA.fees;

    const risks = LIBRARY_DATA.risks.filter((item) => {
      if (!code) return true;
      return item.scopes.includes('all') || item.scopes.includes(code);
    });

    res.json({
      success: true,
      data: {
        selectedCode: code || null,
        contracts,
        fees,
        risks,
        updatedAt: Date.now()
      }
    });
  } catch (error) {
    console.error('获取资料室信息失败:', error);
    res.status(500).json({ success: false, error: '获取资料室信息失败' });
  }
});

/**
 * GET /api/market/news/analysis - AI 深度解读新闻
 */
router.get('/news/analysis', requireAuth, async (req, res) => {
  const title = req.query.title;
  if (!title) {
    return res.status(400).json({ success: false, error: '缺少新闻标题参数' });
  }
  
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

    let content = '这是一段默认的模拟解读：该新闻表明市场可能会有较大波动，请注意控制风险，做好仓位管理。';

    if (apiKey && apiKey !== 'your-deepseek-api-key-here') {
      const fetchApi = typeof fetch !== 'undefined' ? fetch : require('node-fetch');
      const response = await fetchApi(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat', 
          messages: [
            { 
              role: 'system', 
              content: '你是一个资深的期货市场分析师。请对以下新闻标题进行深度解读，字数在100字以内，直接给出结论和潜在的市场影响。不要使用任何Markdown格式。' 
            },
            { role: 'user', content: `新闻标题：${title}` }
          ],
          max_tokens: 150,
          temperature: 0.7
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.choices?.[0]?.message?.content) {
          content = data.choices[0].message.content.trim();
        }
      } else {
        console.error('DeepSeek API 调用失败:', response.status, response.statusText);
      }
    }

    res.json({ success: true, data: content });
  } catch (error) {
    console.error('新闻 AI 解读失败:', error);
    res.status(500).json({ success: false, error: '服务器生成解读失败' });
  }
});

router.get('/news/detail', requireAuth, async (req, res) => {
  try {
    const id = req.query.id;
    const title = req.query.title;

    let rawTitle = title;
    let news = null;
    if (id) {
      news = await prisma.news.findUnique({ where: { id: String(id) } });
      if (!news) return res.status(404).json({ success: false, error: '新闻不存在' });
      rawTitle = rawTitle || news.title;
    }
    if (!rawTitle) return res.status(400).json({ success: false, error: '缺少新闻标题参数' });

    rawTitle = String(rawTitle)
      .replace(/^\[[^\]]+\]\s*/, '')
      .replace(/^【[^】]+】\s*/, '')
      .trim();

    const sinaUrl = 'https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2509&k=&num=20&page=1';
    const r = await fetch(sinaUrl);
    const j = await r.json();
    const list = j?.result?.data || [];
    const item = list.find(a => a?.title === rawTitle) || list.find(a => String(a?.title || '').includes(rawTitle));
    if (!item) return res.json({ success: true, data: { content: '', url: '' } });

    const detail = String(item.intro || item.summary || item.wapsummary || '').trim();
    const link = String(item.url || item.wapurl || '').trim();

    if (news && detail) {
      const isBoilerplate = !news.content || news.content.includes(`市场快讯：${rawTitle}`);
      if (isBoilerplate) {
        await prisma.news.update({
          where: { id: news.id },
          data: { content: `${detail}${link ? `\n\n原文链接: ${link}` : ''}` }
        });
      }
    }

    res.json({ success: true, data: { content: detail, url: link } });
  } catch (e) {
    console.error('获取新闻详情失败:', e);
    res.status(500).json({ success: false, error: '获取新闻详情失败' });
  }
});

/**
 * GET /api/market/news - 获取公开新闻 (结合用户画像智能推送)
 */
router.get('/news', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  try {
    const now = new Date();
    const news = await prisma.news.findMany({
      where: { releaseAt: { lte: now } },
      orderBy: { timestamp: 'desc' },
      take: 40 // 多取一些，以便过滤和排序
    });

    // 获取用户当前任务和持仓
    const userTasks = await prisma.task.findMany({
      where: { userId, status: 'pending' }
    });
    const userPositions = await prisma.position.findMany({
      where: { userId, status: 'OPEN' }
    });

    // 提取相关品种关键字
    const activeVarieties = new Set();
    userTasks.forEach(t => {
      if (t.name.includes('螺纹钢') || t.description?.includes('螺纹钢')) activeVarieties.add('RB0');
      if (t.name.includes('铁矿石') || t.description?.includes('铁矿石')) activeVarieties.add('I0');
      if (t.name.includes('黄金') || t.description?.includes('黄金')) activeVarieties.add('AU0');
      if (t.name.includes('铜') || t.description?.includes('铜')) activeVarieties.add('CU0');
      // 可以根据需要增加更多映射
    });
    userPositions.forEach(p => activeVarieties.add(p.code));

    // 标记相关性并排序：相关的排前面，其余按时间
    const processedNews = news.map(n => {
      const isRelevant = n.variety && activeVarieties.has(n.variety);
      return {
        ...n,
        isRelevant: !!isRelevant
      };
    });

    processedNews.sort((a, b) => {
      if (a.isRelevant && !b.isRelevant) return -1;
      if (!a.isRelevant && b.isRelevant) return 1;
      return b.timestamp.getTime() - a.timestamp.getTime();
    });

    // 如果查不到真实新闻，则使用 Mock 数据兜底，防止前端组件不渲染
    if (processedNews.length === 0) {
      const mockNews = MARKET_DATA.news.map((n, index) => ({
        id: 'mock-' + index,
        title: n.title,
        content: `这是系统提供的模拟新闻内容：${n.title}`,
        source: 'Mock System',
        level: 'info',
        variety: n.variety,
        timestamp: new Date(n.time),
        isRelevant: false
      }));
      return res.json({ success: true, data: mockNews });
    }

    // 只返回前 20 条给前端
    res.json({ success: true, data: processedNews.slice(0, 20) });
  } catch (error) {
    console.error('获取公开新闻失败:', error);
    res.status(500).json({ error: '获取新闻失败' });
  }
});
router.get('/intel', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  try {
    const now = new Date();
    
    // 获取未公开的 T0 情报
    const availableIntel = await prisma.news.findMany({
      where: { tier: 'T0', releaseAt: { gt: now } },
      orderBy: { createdAt: 'desc' }
    });

    const userIntels = await prisma.userIntel.findMany({
      where: { userId },
      include: { news: true }
    });
    const boughtIds = userIntels.map(ui => ui.newsId);

    const intelList = availableIntel.map(intel => {
      const isBought = boughtIds.includes(intel.id);
      return {
        id: intel.id,
        tier: intel.tier,
        variety: intel.variety,
        title: isBought ? intel.title : `[加密情报] 关于 ${intel.variety || '某品种'} 的重大消息`,
        content: isBought ? intel.content : '购买后解锁详细内容',
        releaseAt: intel.releaseAt.getTime(),
        price: 500, // 固定价格
        isBought
      };
    });

    res.json({ success: true, data: intelList });
  } catch (error) {
    console.error('获取情报失败:', error);
    res.status(500).json({ error: '获取情报失败' });
  }
});

/**
 * POST /api/market/intel/buy - 购买情报
 */
router.post('/intel/buy', requireAuth, async (req, res) => {
  const userId = getSessionUserId(req);
  const { newsId } = req.body;

  try {
    await prisma.$transaction(async (tx) => {
      const intel = await tx.news.findUnique({ where: { id: newsId } });
      if (!intel || intel.releaseAt <= new Date()) throw new Error('INTEL_EXPIRED');
      
      const user = await tx.user.findUnique({ where: { id: userId } });
      const price = 500;
      if ((user.money || 0) < price) throw new Error('INSUFFICIENT_FUNDS');

      const existing = await tx.userIntel.findUnique({
        where: { userId_newsId: { userId, newsId } }
      });
      if (existing) throw new Error('ALREADY_BOUGHT');

      await tx.user.update({
        where: { id: userId },
        data: { money: user.money - price }
      });

      await tx.userIntel.create({
        data: { userId, newsId }
      });
    });

    res.json({ success: true });
  } catch (error) {
    if (error.message === 'INTEL_EXPIRED') return res.status(400).json({ error: '该情报已过期或公开' });
    if (error.message === 'INSUFFICIENT_FUNDS') return res.status(400).json({ error: '资金不足' });
    if (error.message === 'ALREADY_BOUGHT') return res.status(400).json({ error: '已购买过该情报' });
    console.error('购买情报失败:', error);
    res.status(500).json({ error: '购买情报失败' });
  }
});

/**
 * GET /api/market/:code - 获取单个品种详情
 */
router.get('/:code', async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const variety = MARKET_DATA.varieties.find(v => v.code === code);

  if (!variety) {
    return res.status(404).json({ error: '品种不存在' });
  }

  const klineCode = toKlineCode(code);

  try {
    const realKlines = await prisma.kline.findMany({
      where: { code: klineCode },
      orderBy: { timestamp: 'desc' },
      take: 30
    });

    if (realKlines.length > 0) {
      return res.json({
        ...variety,
        klines: realKlines.reverse().map(k => ({
          open: k.open,
          close: k.close,
          high: k.high,
          low: k.low,
          volume: k.volume,
          timestamp: k.timestamp
        })),
        updateTime: Date.now(),
        source: 'real'
      });
    }
  } catch (e) {
    console.error('获取真实详情失败:', e.message);
  }

  const klines = [];
  let price = variety.price * 0.95;
  for (let i = 0; i < 30; i++) {
    const open = price;
    const close = price * (1 + (Math.random() - 0.5) * 0.04);
    const high = Math.max(open, close) * (1 + Math.random() * 0.01);
    const low = Math.min(open, close) * (1 - Math.random() * 0.01);
    klines.push({ open, close, high, low, volume: Math.floor(Math.random() * 100000) });
    price = close;
  }

  res.json({
    ...variety,
    klines,
    updateTime: Date.now(),
    source: 'mock'
  });
});

/**
 * GET /api/market/feed/status - 获取当前行情服务的运行状态
 */
router.get('/feed/status', (req, res) => {
  res.json({ 
    success: true, 
    status: marketFeed.started ? 'running' : 'stopped' 
  });
});

/**
 * POST /api/market/feed/toggle - 切换行情服务状态
 */
router.post('/feed/toggle', (req, res) => {
  try {
    const { action } = req.body;
    
    if (action === 'start') {
      const intervalMs = process.env.MARKET_FEED_INTERVAL 
        ? parseInt(process.env.MARKET_FEED_INTERVAL, 10) 
        : 2000;
      marketFeed.start({ intervalMs });
    } else if (action === 'stop') {
      marketFeed.stop();
    } else {
      return res.status(400).json({ success: false, error: '无效的操作参数' });
    }
    
    res.json({ 
      success: true, 
      status: marketFeed.started ? 'running' : 'stopped' 
    });
  } catch (error) {
    console.error('切换行情服务状态失败:', error);
    res.status(500).json({ success: false, error: '操作失败' });
  }
});

module.exports = router;
