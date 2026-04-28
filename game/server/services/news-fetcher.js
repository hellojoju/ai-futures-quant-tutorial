// 替换 axios 为原生 fetch
const prisma = require('../utils/prisma');
const aiNpc = require('./ai-npc'); 

const SINA_ROLL_API = 'https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2509&k=&num=5&page=1';

const fs = require('fs');

async function callLLMSentiment(title) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    console.warn('[NewsFetcher] DEEPSEEK_API_KEY 未配置，使用模拟情感分析');
    return mockSentiment(title);
  }

  try {
    const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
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
            content: '你是一个金融情感分析助手。请分析以下新闻标题对大宗商品（如螺纹钢、铁矿石、黄金）的影响。返回格式必须严格为 JSON：{"variety": "相关品种代码如RB0, I0, AU0，如果不相关填null", "sentiment": -1到1的浮点数, "isImportant": true/false}'
          },
          { role: 'user', content: title }
        ],
        temperature: 0.1
      })
    });

    const json = await res.json();
    if (json.choices && json.choices.length > 0) {
      const text = json.choices[0].message.content;
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
    }
    return mockSentiment(title);
  } catch (e) {
    console.error('[NewsFetcher] LLM 情感分析失败:', e.message);
    return mockSentiment(title);
  }
}

function mockSentiment(title) {
  const isBullish = title.includes('涨') || title.includes('利好') || title.includes('刺激');
  const isBearish = title.includes('跌') || title.includes('利空') || title.includes('萎缩');
  const isRB = title.includes('钢') || title.includes('基建') || title.includes('地产');
  
  if (!isBullish && !isBearish && !isRB) return { variety: null, sentiment: 0, isImportant: false };
  
  return {
    variety: isRB ? 'RB0' : 'RB0', // Default to RB0 for testing
    sentiment: isBullish ? 0.8 : (isBearish ? -0.8 : 0),
    isImportant: Math.random() > 0.5
  };
}

async function fetchRealNews() {
  try {
    const res = await fetch(SINA_ROLL_API);
    const data = await res.json();
    if (data && data.result && data.result.data) {
      const articles = data.result.data;
      if (articles.length === 0) return;

      // 选最新的一条
      const latest = articles[0];
      const title = latest.title;
      const detail = (latest.intro || latest.summary || latest.wapsummary || '').trim();
      const link = (latest.url || latest.wapurl || '').trim();
      const contentText = detail ? `${detail}${link ? `\n\n原文链接: ${link}` : ''}` : `市场快讯：${title}`;

      // 检查数据库是否已存在
      const existing = await prisma.news.findFirst({
        where: { title }
      });

      if (existing) return;

      console.log(`[NewsFetcher] 抓取到真实新闻: ${title}`);
      
      // LLM 分析
      const analysis = await callLLMSentiment(title);
      
      if (analysis && analysis.isImportant && analysis.variety) {
        // 转化为 T0 级别情报 (5 分钟后公开)
        const releaseTime = new Date(Date.now() + 5 * 60 * 1000);
        await prisma.news.create({
          data: {
            title: `[彭博/路透] ${title}`,
            content: `根据最新外部真实资讯：${detail || title}。\n\n相关品种：${analysis.variety}。${link ? `\n\n原文链接: ${link}` : ''}`,
            source: 'Real World News',
            level: 'urgent',
            tier: 'T0',
            variety: analysis.variety,
            timestamp: new Date(),
            releaseAt: releaseTime
          }
        });
        console.log(`[NewsFetcher] 已生成 T0 真实情报: ${title}`);
      } else {
        // 普通 T2 新闻
        await prisma.news.create({
          data: {
            title: title,
            content: contentText,
            source: 'Sina Finance',
            level: 'info',
            tier: 'T2',
            variety: analysis?.variety || null,
            timestamp: new Date(),
            releaseAt: new Date()
          }
        });
        console.log(`[NewsFetcher] 已生成 T2 真实新闻: ${title}`);
      }
    }
  } catch (error) {
    console.error('[NewsFetcher] 抓取真实新闻失败:', error.message);
  }
}

async function fetchMorningNewsBatch() {
  try {
    console.log('[NewsFetcher] 开始抓取晨间批量新闻...');
    const batchUrl = SINA_ROLL_API.replace('num=5', 'num=20');
    const res = await fetch(batchUrl);
    const data = await res.json();
    
    if (data && data.result && data.result.data) {
      const articles = data.result.data;
      if (articles.length === 0) return;

      for (let i = 0; i < articles.length; i++) {
        const title = articles[i].title;
        const detail = (articles[i].intro || articles[i].summary || articles[i].wapsummary || '').trim();
        const link = (articles[i].url || articles[i].wapurl || '').trim();
        const contentText = detail ? `${detail}${link ? `\n\n原文链接: ${link}` : ''}` : `市场快讯：${title}`;

        const existing = await prisma.news.findFirst({
          where: { title: { contains: title } }
        });

        if (existing) continue;

        console.log(`[NewsFetcher] 晨间批量抓取到真实新闻: ${title}`);
        
        const analysis = await callLLMSentiment(title);
        
        if (analysis && analysis.isImportant && analysis.variety) {
          await prisma.news.create({
            data: {
              title: `[晨报重要资讯] ${title}`,
              content: `【晨间重要宏观/行业资讯】${detail || title}\n\n相关品种：${analysis.variety}。${link ? `\n\n原文链接: ${link}` : ''}`,
              source: 'Real World News',
              level: 'urgent',
              tier: 'T0',
              variety: analysis.variety,
              timestamp: new Date(),
              releaseAt: new Date() // 晨报直接公开
            }
          });
          console.log(`[NewsFetcher] 已生成晨间 T0 真实情报: ${title}`);
        } else {
          await prisma.news.create({
            data: {
              title: title,
              content: contentText,
              source: 'Sina Finance',
              level: 'info',
              tier: 'T2',
              variety: analysis?.variety || null,
              timestamp: new Date(),
              releaseAt: new Date()
            }
          });
          console.log(`[NewsFetcher] 已生成晨间 T2 真实新闻: ${title}`);
        }
        
        // 避免触发 API 速率限制
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      console.log('[NewsFetcher] 晨间新闻批量抓取完成。');
    }
  } catch (error) {
    console.error('[NewsFetcher] 晨间新闻抓取失败:', error.message);
  }
}

module.exports = {
  fetchRealNews,
  fetchMorningNewsBatch
};
