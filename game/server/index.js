/**
 * 量化交易养成游戏 - 后端服务
 */

// 加载环境变量
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const prisma = require('./utils/prisma');
const marketFeed = require('./services/market-feed');
const guestCleaner = require('./services/guest-cleaner');

const app = express();
const PORT = process.env.PORT || 3001;
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET;

if (isProduction && !sessionSecret) {
  throw new Error('生产环境必须配置 SESSION_SECRET');
}

// 中间件
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());

if (isProduction) {
  app.set('trust proxy', 1);
}

// Session 配置
app.use(session({
  name: 'quant.sid',
  secret: sessionSecret || 'dev-only-quant-game-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: isProduction,
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// API 路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/market', require('./routes/market'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/skills', require('./routes/skills'));
app.use('/api/trading', require('./routes/trading'));
app.use('/api/strategies', require('./routes/strategies'));
app.use('/api/leaderboard', require('./routes/leaderboard'));
app.use('/api/quest', require('./routes/quest'));
app.use('/api/evaluation', require('./routes/evaluation'));
app.use('/api/run', require('./routes/run'));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

async function startServer() {
  try {
    if (typeof prisma.$ready === 'function') {
      await prisma.$ready();
    }

    app.listen(PORT, () => {
      console.log(`🎮 游戏服务已启动: http://localhost:${PORT}`);
      console.log(`📊 API 地址: http://localhost:${PORT}/api`);
      
      if (process.env.DISABLE_MARKET_FEED === 'true') {
        console.log('⚠️ 行情抓取服务已禁用 (DISABLE_MARKET_FEED=true)');
      } else {
        const intervalMs = process.env.MARKET_FEED_INTERVAL
          ? parseInt(process.env.MARKET_FEED_INTERVAL, 10)
          : 2000;
        marketFeed.start({ intervalMs });
        console.log(`📈 行情抓取服务已启动，抓取频率: ${intervalMs}ms`);
      }

      guestCleaner.start();
    });
  } catch (error) {
    console.error('服务启动失败:', error);
    process.exit(1);
  }
}

startServer();
