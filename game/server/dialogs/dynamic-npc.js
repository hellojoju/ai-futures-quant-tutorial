const prisma = require('../utils/prisma');

const mentorQuotes = [
  '止损就像刹车，没刹车的车你敢开？',
  '别追涨杀跌，那是给韭菜准备的剧本。',
  '策略再好，心态崩了也没用。',
  '回测曲线比我的心电图还好看？别高兴太早。',
  '亏钱是交学费，赚钱才是本事。',
  '一笔交易赚不赚钱不重要，重要的是能不能活下来。'
];

const retailProfitQuotes = [
  '哈哈，我早就说了这波必赚！',
  '趋势出来了就拿稳，让利润奔跑！',
  '跟着大佬做，吃香喝辣！'
];

const retailLossQuotes = [
  '哎呀，这行情太变态了，主力在洗盘！',
  '这绝对是假突破，我要扛到最后！',
  '老天爷，怎么我一买就跌？'
];

async function generateDynamicQuote(npcId) {
  try {
    // 1. 获取最新的一条新闻（如果有）
    const latestNews = await prisma.news.findFirst({
      orderBy: { timestamp: 'desc' }
    });

    if (latestNews) {
      const { title, variety, level, timestamp } = latestNews;
      const isUrgent = level === 'urgent';
      const hoursAgo = (Date.now() - timestamp.getTime()) / (1000 * 60 * 60);

      // 如果新闻是 24 小时内的，生成针对性对话
      if (hoursAgo < 24) {
        if (npcId === 'mentor') {
          if (isUrgent) {
            return `看到刚才的新闻没？【${title}】。这种极端行情下，没设止损的人这会儿估计已经爆仓了。你要引以为戒。`;
          } else {
            return `最近市场有点动作，【${title}】。做交易最怕的就是被信息带着跑，要坚守自己的策略。`;
          }
        } else if (npcId === 'profit-trader') {
          return `哈哈！你看了新闻吗？【${title}】！我早就埋伏好了，这波赚麻了！`;
        } else if (npcId === 'loss-trader') {
          return `这什么鬼新闻！【${title}】？我刚好做反了，主力一定是在盯着我的仓位！`;
        }
      }
    }

    // 2. 如果没有近期新闻，找最近一条波动较大的K线
    const recentKline = await prisma.kline.findFirst({
      orderBy: { timestamp: 'desc' }
    });

    if (recentKline && recentKline.open > 0) {
      const change = (recentKline.close - recentKline.open) / recentKline.open;
      const changePct = (change * 100).toFixed(2);
      
      if (Math.abs(change) > 0.01) {
        const varietyName = recentKline.code.replace('0', '');
        const isUp = change > 0;
        
        if (npcId === 'mentor') {
          return `刚才这根K线，【${varietyName}】${isUp ? '涨' : '跌'}了 ${Math.abs(changePct)}%。这种波动率，你的保证金够抗几下？`;
        } else if (npcId === 'profit-trader') {
          return `刺激！【${varietyName}】直接${isUp ? '拉升' : '跳水'} ${Math.abs(changePct)}%！顺势而为就是爽！`;
        } else if (npcId === 'loss-trader') {
          return `气死我了，【${varietyName}】怎么突然${isUp ? '涨' : '跌'}了 ${Math.abs(changePct)}%？！我还在扛单啊！`;
        }
      }
    }
  } catch (e) {
    console.error('获取动态NPC对话失败:', e.message);
  }

  // 3. 兜底静态语录
  if (npcId === 'mentor') {
    return mentorQuotes[Math.floor(Math.random() * mentorQuotes.length)];
  } else if (npcId === 'profit-trader') {
    return retailProfitQuotes[Math.floor(Math.random() * retailProfitQuotes.length)];
  } else if (npcId === 'loss-trader') {
    return retailLossQuotes[Math.floor(Math.random() * retailLossQuotes.length)];
  }

  return '你好，今天行情不错。';
}

module.exports = {
  generateDynamicQuote
};
