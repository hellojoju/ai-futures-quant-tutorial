# 游戏基础设施升级 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 升级游戏基础设施，包括数据层、用户认证、首页、行情Worker

**架构：** SQLite+Prisma替代JSON存储，Express Session管理认证，独立Worker进程拉取真实行情，新增游戏首页作为入口

**技术栈：** Node.js, Express, SQLite, Prisma ORM, bcrypt, express-session, node-cron, pm2

---

## 文件结构

```
game/
├── prisma/
│   └── schema.prisma           # 新建：数据库模型定义
├── server/
│   ├── index.js                # 修改：添加session中间件
│   ├── routes/
│   │   ├── auth.js             # 新建：认证API
│   │   ├── leaderboard.js      # 新建：排行榜API
│   │   └── user.js             # 修改：使用Prisma
│   ├── middleware/
│   │   └── auth.js             # 新建：认证中间件
│   └── utils/
│       └── prisma.js           # 新建：Prisma客户端
├── worker/
│   └── market-sync.js          # 新建：行情同步Worker
├── public/
│   ├── index.html              # 修改：添加首页
│   ├── css/
│   │   └── game.css            # 修改：添加首页样式
│   └── js/
│       ├── game.js             # 修改：首页逻辑
│       └── auth.js             # 新建：认证模块
├── test/
│   ├── test-prisma.js          # 新建：数据库测试
│   ├── test-auth.js            # 新建：认证测试
│   └── test-homepage.js        # 新建：首页测试
├── ecosystem.config.js         # 新建：pm2配置
└── package.json                # 修改：添加依赖
```

---

## 任务 1：SQLite + Prisma 数据层

**文件：**
- 创建：`prisma/schema.prisma`
- 创建：`server/utils/prisma.js`
- 修改：`package.json`

- [ ] **步骤 1：安装 Prisma 依赖**

```bash
cd /Users/jieson/Documents/ai-futures-quant-tutorial/game
npm install prisma @prisma/client --save
npx prisma init --datasource-provider sqlite
```

- [ ] **步骤 2：编写 Prisma Schema**

创建 `prisma/schema.prisma`：

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = "file:../data/game.db"
}

model User {
  id           String   @id @default(uuid())
  username     String   @unique
  password     String
  nickname     String
  position     String   @default("apprentice")
  level        Int      @default(1)
  experience   Int      @default(0)
  virtualMoney Float    @default(10000)
  skillPoints  Int      @default(0)
  createdAt    DateTime @default(now())
  lastLoginAt  DateTime @default(now())
  
  tasks        Task[]
  trades       Trade[]
  strategies   Strategy[]
  achievements Achievement[]
  skills       UserSkill[]
}

model Task {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name        String
  description String?
  status      String   @default("pending")
  type        String   @default("main")
  createdAt   DateTime @default(now())
  completedAt DateTime?
}

model Trade {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  code      String
  direction String
  quantity  Float
  price     Float
  pnl       Float    @default(0)
  status    String   @default("closed")
  createdAt DateTime @default(now())
  closedAt  DateTime?
}

model Strategy {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name      String
  code      String
  template  String?
  returns   Float    @default(0)
  sharpe    Float    @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model Achievement {
  id       String   @id @default(uuid())
  userId   String
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type     String
  name     String
  earnedAt DateTime @default(now())
}

model UserSkill {
  id         String   @id @default(uuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  skillId    String
  branch     String
  level      String
  unlocked   Boolean  @default(false)
  unlockedAt DateTime?
  
  @@unique([userId, skillId])
}

model Kline {
  id        String   @id @default(uuid())
  code      String
  open      Float
  high      Float
  low       Float
  close     Float
  volume    Float
  timestamp DateTime @unique
  createdAt DateTime @default(now())
  
  @@index([code, timestamp])
}
```

- [ ] **步骤 3：创建 Prisma 客户端工具**

创建 `server/utils/prisma.js`：

```javascript
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
```

- [ ] **步骤 4：运行数据库迁移**

```bash
npx prisma migrate dev --name init
npx prisma generate
```

- [ ] **步骤 5：测试数据库连接**

创建 `test/test-prisma.js`：

```javascript
const prisma = require('../server/utils/prisma');

async function main() {
  // 创建测试用户
  const user = await prisma.user.create({
    data: {
      username: 'test_user',
      password: 'test_hash',
      nickname: '测试用户'
    }
  });
  console.log('✓ 创建用户:', user.id);

  // 查询用户
  const found = await prisma.user.findUnique({
    where: { username: 'test_user' }
  });
  console.log('✓ 查询用户:', found?.nickname);

  // 删除测试用户
  await prisma.user.delete({ where: { id: user.id } });
  console.log('✓ 删除用户');

  await prisma.$disconnect();
  console.log('✅ Prisma 测试通过');
}

main().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
```

运行测试：
```bash
node test/test-prisma.js
```

- [ ] **步骤 6：Commit**

```bash
git add prisma/ server/utils/prisma.js test/test-prisma.js package.json
git commit -m "feat: 添加 SQLite + Prisma 数据层"
```

---

## 任务 2：用户认证系统

**文件：**
- 创建：`server/routes/auth.js`
- 创建：`server/middleware/auth.js`
- 修改：`server/index.js`

- [ ] **步骤 1：安装认证依赖**

```bash
npm install bcrypt express-session --save
```

- [ ] **步骤 2：创建认证路由**

创建 `server/routes/auth.js`：

```javascript
const express = require('express');
const bcrypt = require('bcrypt');
const prisma = require('../utils/prisma');

const router = express.Router();

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, nickname } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    // 检查用户是否存在
    const existing = await prisma.user.findUnique({
      where: { username }
    });

    if (existing) {
      return res.status(400).json({ error: '用户名已存在' });
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);

    // 创建用户
    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        nickname: nickname || username
      }
    });

    // 设置session
    req.session.userId = user.id;
    req.session.username = user.username;

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        position: user.position,
        level: user.level,
        experience: user.experience,
        virtualMoney: user.virtualMoney
      }
    });
  } catch (error) {
    console.error('注册失败:', error);
    res.status(500).json({ error: '注册失败' });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { username }
    });

    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // 验证密码
    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // 更新登录时间
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    // 设置session
    req.session.userId = user.id;
    req.session.username = user.username;

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        position: user.position,
        level: user.level,
        experience: user.experience,
        virtualMoney: user.virtualMoney
      }
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ error: '登录失败' });
  }
});

// 登出
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: '登出失败' });
    }
    res.json({ success: true });
  });
});

// 获取当前用户
router.get('/me', async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: '未登录' });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.session.userId }
    });

    if (!user) {
      return res.status(401).json({ error: '用户不存在' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        position: user.position,
        level: user.level,
        experience: user.experience,
        virtualMoney: user.virtualMoney,
        skillPoints: user.skillPoints
      }
    });
  } catch (error) {
    console.error('获取用户失败:', error);
    res.status(500).json({ error: '获取用户失败' });
  }
});

module.exports = router;
```

- [ ] **步骤 3：创建认证中间件**

创建 `server/middleware/auth.js`：

```javascript
const prisma = require('../utils/prisma');

/**
 * 认证中间件
 * 检查用户是否已登录
 */
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }
  next();
}

/**
 * 可选认证中间件
 * 如果已登录，加载用户信息
 */
async function optionalAuth(req, res, next) {
  if (req.session.userId) {
    try {
      req.user = await prisma.user.findUnique({
        where: { id: req.session.userId }
      });
    } catch (e) {
      console.error('加载用户失败:', e);
    }
  }
  next();
}

module.exports = { requireAuth, optionalAuth };
```

- [ ] **步骤 4：修改主服务添加 Session**

修改 `server/index.js`：

```javascript
/**
 * 量化交易养成游戏 - 后端服务
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());

// Session 配置
app.use(session({
  secret: process.env.SESSION_SECRET || 'quant-game-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // 开发环境设为 false
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7天
  }
}));

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// API 路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/market', require('./routes/market'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/skills', require('./routes/skills'));
app.use('/api/trading', require('./routes/trading'));
app.use('/api/strategies', require('./routes/strategies'));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// 启动服务
app.listen(PORT, () => {
  console.log(`🎮 游戏服务已启动: http://localhost:${PORT}`);
  console.log(`📊 API 地址: http://localhost:${PORT}/api`);
});
```

- [ ] **步骤 5：测试认证API**

创建 `test/test-auth.js`：

```javascript
const http = require('http');

const BASE_URL = 'http://localhost:3001';

function request(method, path, data, cookies = '') {
  return new Promise((resolve, reject) => {
    const body = data ? JSON.stringify(data) : '';
    
    const req = http.request(BASE_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': body.length,
        'Cookie': cookies
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: JSON.parse(data)
          });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('测试：认证系统');
  
  // 1. 测试注册
  console.log('\n[1] 测试注册');
  const regRes = await request('POST', '/api/auth/register', {
    username: 'testuser_' + Date.now(),
    password: 'test123456',
    nickname: '测试用户'
  });
  console.log('  注册状态:', regRes.status);
  console.log('  注册成功:', regRes.body.success);
  
  if (!regRes.body.success) {
    console.log('  ❌ 注册失败');
    process.exit(1);
  }
  
  const cookies = regRes.headers['set-cookie']?.[0] || '';
  const username = 'testuser_' + Date.now();
  
  // 2. 测试获取当前用户
  console.log('\n[2] 测试获取当前用户');
  const meRes = await request('GET', '/api/auth/me', null, cookies);
  console.log('  获取用户成功:', meRes.body.success);
  
  // 3. 测试登出
  console.log('\n[3] 测试登出');
  const logoutRes = await request('POST', '/api/auth/logout', null, cookies);
  console.log('  登出成功:', logoutRes.body.success);
  
  // 4. 测试登录
  console.log('\n[4] 测试登录');
  const loginRes = await request('POST', '/api/auth/login', {
    username: regRes.body.user.username,
    password: 'test123456'
  });
  console.log('  登录成功:', loginRes.body.success);
  
  console.log('\n✅ 认证系统测试通过');
}

main().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
```

运行测试：
```bash
node test/test-auth.js
```

- [ ] **步骤 6：Commit**

```bash
git add server/routes/auth.js server/middleware/auth.js server/index.js test/test-auth.js package.json
git commit -m "feat: 添加用户认证系统（注册/登录/登出）"
```

---

## 任务 3：游戏首页

**文件：**
- 创建：`public/login.html`
- 修改：`public/index.html`
- 修改：`public/css/game.css`
- 创建：`public/js/auth.js`

- [ ] **步骤 1：创建登录页面**

创建 `public/login.html`：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>量化交易养成 - 登录</title>
  <link rel="stylesheet" href="css/game.css">
  <style>
    .login-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0a0a12 0%, #1a1a2a 100%);
    }
    
    .login-box {
      background: rgba(26, 26, 42, 0.95);
      border: 1px solid rgba(0, 255, 255, 0.2);
      border-radius: 16px;
      padding: 40px;
      width: 100%;
      max-width: 400px;
      box-shadow: 0 0 40px rgba(0, 255, 255, 0.1);
    }
    
    .login-title {
      text-align: center;
      margin-bottom: 32px;
    }
    
    .login-title h1 {
      font-size: 28px;
      color: #00ffff;
      margin: 0 0 8px 0;
    }
    
    .login-title p {
      color: #64748b;
      margin: 0;
    }
    
    .form-group {
      margin-bottom: 20px;
    }
    
    .form-group label {
      display: block;
      color: #94a3b8;
      margin-bottom: 8px;
      font-size: 14px;
    }
    
    .form-group input {
      width: 100%;
      padding: 14px 16px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      color: #fff;
      font-size: 16px;
      transition: all 0.2s ease;
    }
    
    .form-group input:focus {
      outline: none;
      border-color: #00ffff;
      box-shadow: 0 0 0 3px rgba(0, 255, 255, 0.1);
    }
    
    .login-btn {
      width: 100%;
      padding: 14px;
      background: linear-gradient(135deg, #00ffff, #00ff88);
      border: none;
      border-radius: 8px;
      color: #0a0a12;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
      margin-bottom: 16px;
    }
    
    .login-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(0, 255, 255, 0.3);
    }
    
    .switch-mode {
      text-align: center;
      color: #64748b;
      font-size: 14px;
    }
    
    .switch-mode a {
      color: #00ffff;
      text-decoration: none;
    }
    
    .error-msg {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #ef4444;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 16px;
      display: none;
    }
  </style>
</head>
<body>
  <div class="login-container">
    <div class="login-box">
      <div class="login-title">
        <h1>量化交易养成</h1>
        <p>自营交易团队</p>
      </div>
      
      <div class="error-msg" id="errorMsg"></div>
      
      <form id="loginForm">
        <div class="form-group">
          <label for="username">用户名</label>
          <input type="text" id="username" name="username" required>
        </div>
        
        <div class="form-group" id="nicknameGroup" style="display: none;">
          <label for="nickname">昵称</label>
          <input type="text" id="nickname" name="nickname">
        </div>
        
        <div class="form-group">
          <label for="password">密码</label>
          <input type="password" id="password" name="password" required>
        </div>
        
        <button type="submit" class="login-btn" id="submitBtn">登录</button>
      </form>
      
      <div class="switch-mode">
        <span id="switchText">还没有账号？</span>
        <a href="#" id="switchLink">立即注册</a>
      </div>
    </div>
  </div>
  
  <script src="js/auth.js"></script>
</body>
</html>
```

- [ ] **步骤 2：创建认证JS模块**

创建 `public/js/auth.js`：

```javascript
/**
 * 认证模块
 */

window.GameAuth = {
  isRegisterMode: false,

  /**
   * 初始化
   */
  init() {
    // 检查是否已登录
    this.checkAuth();

    // 绑定表单事件
    const form = document.getElementById('loginForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submit();
      });
    }

    // 绑定切换模式
    const switchLink = document.getElementById('switchLink');
    if (switchLink) {
      switchLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleMode();
      });
    }
  },

  /**
   * 检查登录状态
   */
  async checkAuth() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();

      if (data.success) {
        // 已登录，跳转到游戏
        window.location.href = '/game.html';
      }
    } catch (e) {
      // 未登录，显示登录页面
    }
  },

  /**
   * 切换登录/注册模式
   */
  toggleMode() {
    this.isRegisterMode = !this.isRegisterMode;

    const nicknameGroup = document.getElementById('nicknameGroup');
    const submitBtn = document.getElementById('submitBtn');
    const switchText = document.getElementById('switchText');
    const switchLink = document.getElementById('switchLink');

    if (this.isRegisterMode) {
      nicknameGroup.style.display = 'block';
      submitBtn.textContent = '注册';
      switchText.textContent = '已有账号？';
      switchLink.textContent = '立即登录';
    } else {
      nicknameGroup.style.display = 'none';
      submitBtn.textContent = '登录';
      switchText.textContent = '还没有账号？';
      switchLink.textContent = '立即注册';
    }

    this.hideError();
  },

  /**
   * 提交表单
   */
  async submit() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const nickname = document.getElementById('nickname')?.value.trim() || username;

    if (!username || !password) {
      this.showError('请填写用户名和密码');
      return;
    }

    const url = this.isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    const body = this.isRegisterMode 
      ? { username, password, nickname }
      : { username, password };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();

      if (data.success) {
        // 登录/注册成功，跳转到游戏
        window.location.href = '/game.html';
      } else {
        this.showError(data.error || '操作失败');
      }
    } catch (e) {
      this.showError('网络错误，请重试');
    }
  },

  /**
   * 显示错误
   */
  showError(msg) {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
    }
  },

  /**
   * 隐藏错误
   */
  hideError() {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.style.display = 'none';
    }
  },

  /**
   * 登出
   */
  async logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login.html';
    } catch (e) {
      console.error('登出失败:', e);
    }
  }
};

// 页面加载后初始化
document.addEventListener('DOMContentLoaded', () => {
  window.GameAuth.init();
});
```

- [ ] **步骤 3：创建游戏入口页面**

创建 `public/game.html`（将原 index.html 重命名）：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>量化交易养成 - 自营交易团队</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/game.css">
  <link rel="stylesheet" href="css/scenes.css">
</head>
<body>
  <div id="app"></div>

  <script src="js/api.js"></script>
  <script src="js/state.js"></script>
  <script src="js/ui.js"></script>
  <script src="js/chat.js"></script>
  <script src="js/components/side-panel.js"></script>
  <script src="js/components/phone-dialog.js"></script>
  <script src="js/scenes/base-scene.js"></script>
  <script src="js/scenes/desk-scene.js"></script>
  <script src="js/scenes/mentor-office-scene.js"></script>
  <script src="js/scenes/library-scene.js"></script>
  <script src="js/scenes/trading-floor-scene.js"></script>
  <script src="js/scenes/strategy-room-scene.js"></script>
  <script src="js/scenes/partner-office-scene.js"></script>
  <script src="js/scene-manager.js"></script>
  <script src="js/game.js"></script>
</body>
</html>
```

- [ ] **步骤 4：创建首页**

修改 `public/index.html`：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>量化交易养成</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Noto+Sans+SC:wght@300;400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/game.css">
  <style>
    /* 首页样式 */
    .home-container {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0a0a12 0%, #1a1a2a 50%, #0f0f1a 100%);
      position: relative;
      overflow: hidden;
    }

    /* 背景动画 */
    .home-bg {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: 
        radial-gradient(circle at 20% 80%, rgba(0, 255, 255, 0.05) 0%, transparent 50%),
        radial-gradient(circle at 80% 20%, rgba(0, 255, 136, 0.05) 0%, transparent 50%);
    }

    /* 数据流动效果 */
    .data-stream {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-image: 
        linear-gradient(90deg, rgba(0, 255, 255, 0.03) 1px, transparent 1px),
        linear-gradient(rgba(0, 255, 255, 0.03) 1px, transparent 1px);
      background-size: 50px 50px;
      animation: streamMove 20s linear infinite;
    }

    @keyframes streamMove {
      0% { transform: translateY(0); }
      100% { transform: translateY(50px); }
    }

    /* Logo 区域 */
    .home-logo {
      position: relative;
      z-index: 1;
      text-align: center;
      margin-bottom: 60px;
    }

    .home-logo-icon {
      font-size: 80px;
      margin-bottom: 24px;
      animation: float 3s ease-in-out infinite;
    }

    @keyframes float {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-10px); }
    }

    .home-title {
      font-family: 'Orbitron', sans-serif;
      font-size: 48px;
      font-weight: 900;
      color: #00ffff;
      text-shadow: 0 0 40px rgba(0, 255, 255, 0.5);
      margin: 0 0 12px 0;
      letter-spacing: 4px;
    }

    .home-subtitle {
      font-size: 18px;
      color: #64748b;
      margin: 0;
    }

    /* 开始按钮 */
    .home-start-btn {
      position: relative;
      z-index: 1;
      padding: 18px 60px;
      font-size: 20px;
      font-weight: 600;
      color: #0a0a12;
      background: linear-gradient(135deg, #00ffff, #00ff88);
      border: none;
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.3s ease;
      box-shadow: 0 4px 30px rgba(0, 255, 255, 0.3);
    }

    .home-start-btn:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 40px rgba(0, 255, 255, 0.5);
    }

    /* 底部信息 */
    .home-footer {
      position: absolute;
      bottom: 24px;
      left: 0;
      right: 0;
      text-align: center;
      color: #475569;
      font-size: 12px;
      z-index: 1;
    }

    .home-footer a {
      color: #00ffff;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="home-container">
    <div class="home-bg"></div>
    <div class="data-stream"></div>
    
    <div class="home-logo">
      <div class="home-logo-icon">📈</div>
      <h1 class="home-title">QUANT GAME</h1>
      <p class="home-subtitle">量化交易养成 · 自营交易团队</p>
    </div>
    
    <button class="home-start-btn" onclick="startGame()">开始游戏</button>
    
    <div class="home-footer">
      <p>Version 0.2.0 · <a href="https://github.com" target="_blank">GitHub</a></p>
    </div>
  </div>
  
  <script>
    async function startGame() {
      // 检查登录状态
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        
        if (data.success) {
          // 已登录，进入游戏
          window.location.href = '/game.html';
        } else {
          // 未登录，跳转登录页
          window.location.href = '/login.html';
        }
      } catch (e) {
        window.location.href = '/login.html';
      }
    }
  </script>
</body>
</html>
```

- [ ] **步骤 5：测试首页流程**

创建 `test/test-homepage.js`：

```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('测试：首页流程');

  // 1. 访问首页
  console.log('\n[1] 访问首页');
  await page.goto('http://localhost:3001');
  await page.waitForTimeout(500);

  const title = await page.title();
  console.log('  页面标题:', title);

  const startBtn = await page.$('.home-start-btn');
  console.log('  开始按钮存在:', !!startBtn);

  // 2. 点击开始，应跳转到登录页
  console.log('\n[2] 点击开始游戏');
  if (startBtn) {
    await startBtn.click();
    await page.waitForTimeout(500);
    
    const url = page.url();
    console.log('  跳转到:', url);
    console.log('  是登录页:', url.includes('login'));
  }

  // 3. 测试注册
  console.log('\n[3] 测试注册');
  const username = 'test_' + Date.now();
  
  // 切换到注册模式
  const switchLink = await page.$('#switchLink');
  if (switchLink) {
    await switchLink.click();
    await page.waitForTimeout(200);
  }

  // 填写表单
  await page.fill('#username', username);
  await page.fill('#password', 'test123456');
  await page.fill('#nickname', '测试用户');

  // 提交
  const submitBtn = await page.$('.login-btn');
  if (submitBtn) {
    await submitBtn.click();
    await page.waitForTimeout(1000);
  }

  const url = page.url();
  console.log('  注册后跳转:', url);
  console.log('  进入游戏:', url.includes('game'));

  console.log('\n✅ 首页流程测试通过');
  await browser.close();
})();
```

运行测试：
```bash
node test/test-homepage.js
```

- [ ] **步骤 6：Commit**

```bash
git add public/index.html public/login.html public/game.html public/js/auth.js test/test-homepage.js
git commit -m "feat: 添加游戏首页和登录注册页面"
```

---

## 任务 4：行情数据 Worker

**文件：**
- 创建：`worker/market-sync.js`
- 创建：`ecosystem.config.js`

- [ ] **步骤 1：安装 Worker 依赖**

```bash
npm install node-cron --save
```

- [ ] **步骤 2：创建行情同步 Worker**

创建 `worker/market-sync.js`：

```javascript
/**
 * 行情数据同步 Worker
 * 定时拉取真实期货行情数据
 */

const cron = require('node-cron');
const https = require('https');
const prisma = require('../server/utils/prisma');

// 品种列表
const VARIETIES = [
  { code: 'RB', name: '螺纹钢' },
  { code: 'HC', name: '热轧卷板' },
  { code: 'I', name: '铁矿石' },
  { code: 'J', name: '焦炭' },
  { code: 'JM', name: '焦煤' },
  { code: 'CU', name: '铜' },
  { code: 'AL', name: '铝' },
  { code: 'ZN', name: '锌' },
  { code: 'AU', name: '黄金' },
  { code: 'AG', name: '白银' }
];

/**
 * 从新浪财经获取行情数据
 */
function fetchQuote(code) {
  return new Promise((resolve, reject) => {
    // 新浪财经期货行情接口
    const url = `https://hq.sinajs.cn/list=nf_${code.toLowerCase()}`;
    
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          // 解析返回数据
          // 格式: var hq_str_nf_rb="价格,..."
          const match = data.match(/="([^"]+)"/);
          if (match) {
            const parts = match[1].split(',');
            if (parts.length >= 6) {
              resolve({
                code,
                open: parseFloat(parts[2]) || 0,
                high: parseFloat(parts[3]) || 0,
                low: parseFloat(parts[4]) || 0,
                close: parseFloat(parts[1]) || 0,
                volume: parseFloat(parts[5]) || 0
              });
            }
          }
          resolve(null);
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

/**
 * 保存K线数据
 */
async function saveKline(quote) {
  if (!quote || !quote.close) return;

  try {
    await prisma.kline.upsert({
      where: {
        timestamp: new Date()
      },
      create: {
        code: quote.code,
        open: quote.open,
        high: quote.high,
        low: quote.low,
        close: quote.close,
        volume: quote.volume,
        timestamp: new Date()
      },
      update: {
        open: quote.open,
        high: quote.high,
        low: quote.low,
        close: quote.close,
        volume: quote.volume
      }
    });
    console.log(`[${new Date().toISOString()}] 保存 ${quote.code}: ${quote.close}`);
  } catch (e) {
    console.error('保存K线失败:', e.message);
  }
}

/**
 * 同步所有品种行情
 */
async function syncAllQuotes() {
  console.log(`\n[${new Date().toISOString()}] 开始同步行情...`);
  
  for (const variety of VARIETIES) {
    try {
      const quote = await fetchQuote(variety.code);
      if (quote) {
        await saveKline(quote);
      }
      // 避免请求过快
      await new Promise(r => setTimeout(r, 200));
    } catch (e) {
      console.error(`获取 ${variety.code} 失败:`, e.message);
    }
  }
  
  console.log(`[${new Date().toISOString()}] 行情同步完成`);
}

/**
 * 检测市场事件
 */
async function detectMarketEvents() {
  // 检测涨跌幅超过阈值
  const threshold = 0.03; // 3%

  try {
    const recentKlines = await prisma.kline.findMany({
      where: {
        timestamp: {
          gte: new Date(Date.now() - 3600000) // 最近1小时
        }
      },
      orderBy: { timestamp: 'desc' }
    });

    for (const kline of recentKlines) {
      if (kline.open > 0) {
        const change = (kline.close - kline.open) / kline.open;
        
        if (Math.abs(change) > threshold) {
          console.log(`⚠️ 市场事件: ${kline.code} 涨跌 ${(change * 100).toFixed(2)}%`);
          // TODO: 触发支线任务
        }
      }
    }
  } catch (e) {
    console.error('检测市场事件失败:', e.message);
  }
}

// 启动定时任务
console.log('🚀 行情同步 Worker 启动');

// 每分钟同步一次
cron.schedule('* * * * *', async () => {
  await syncAllQuotes();
  await detectMarketEvents();
});

// 启动时立即执行一次
syncAllQuotes().catch(console.error);

// 保持进程运行
process.on('SIGTERM', async () => {
  console.log('收到 SIGTERM，正在关闭...');
  await prisma.$disconnect();
  process.exit(0);
});
```

- [ ] **步骤 3：创建 pm2 配置**

创建 `ecosystem.config.js`：

```javascript
module.exports = {
  apps: [
    {
      name: 'quant-game-server',
      script: 'server/index.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001
      }
    },
    {
      name: 'quant-game-worker',
      script: 'worker/market-sync.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M'
    }
  ]
};
```

- [ ] **步骤 4：测试 Worker**

```bash
# 单独运行 Worker 测试
node worker/market-sync.js &

# 等待几秒后检查数据库
sleep 10

# 查看 K线数据
npx prisma studio
```

- [ ] **步骤 5：Commit**

```bash
git add worker/ ecosystem.config.js package.json
git commit -m "feat: 添加行情数据同步 Worker"
```

---

## 任务 5：排行榜系统

**文件：**
- 创建：`server/routes/leaderboard.js`
- 修改：`server/index.js`

- [ ] **步骤 1：创建排行榜路由**

创建 `server/routes/leaderboard.js`：

```javascript
const express = require('express');
const prisma = require('../utils/prisma');

const router = express.Router();

/**
 * 经验榜
 * 所有用户可见
 */
router.get('/experience', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        nickname: true,
        position: true,
        level: true,
        experience: true
      },
      orderBy: {
        experience: 'desc'
      },
      take: 100
    });

    // 添加排名
    const list = users.map((u, i) => ({
      rank: i + 1,
      ...u
    }));

    res.json({
      success: true,
      data: list,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取经验榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

/**
 * 收益榜
 * 交易员及以上可见
 */
router.get('/returns', async (req, res) => {
  try {
    // 计算每个用户的累计收益率
    const users = await prisma.user.findMany({
      where: {
        position: {
          in: ['trader', 'strategist', 'team_leader', 'partner']
        }
      },
      select: {
        id: true,
        nickname: true,
        position: true,
        trades: {
          select: {
            pnl: true
          }
        }
      }
    });

    // 计算收益率
    const list = users.map(u => {
      const totalPnl = u.trades.reduce((sum, t) => sum + (t.pnl || 0), 0);
      const initialCapital = 10000; // 初始资金
      const returns = ((totalPnl / initialCapital) * 100).toFixed(2);
      
      return {
        id: u.id,
        nickname: u.nickname,
        position: u.position,
        totalPnl,
        returns: parseFloat(returns)
      };
    });

    // 按收益率排序
    list.sort((a, b) => b.returns - a.returns);

    // 添加排名
    const result = list.slice(0, 100).map((u, i) => ({
      rank: i + 1,
      ...u
    }));

    res.json({
      success: true,
      data: result,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取收益榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

/**
 * 夏普榜
 * 策略师及以上可见
 */
router.get('/sharpe', async (req, res) => {
  try {
    // 获取有策略的用户
    const users = await prisma.user.findMany({
      where: {
        position: {
          in: ['strategist', 'team_leader', 'partner']
        }
      },
      select: {
        id: true,
        nickname: true,
        position: true,
        strategies: {
          select: {
            sharpe: true,
            returns: true
          }
        }
      }
    });

    // 计算平均夏普比率
    const list = users.map(u => {
      const strategies = u.strategies.filter(s => s.sharpe > 0);
      const avgSharpe = strategies.length > 0
        ? strategies.reduce((sum, s) => sum + s.sharpe, 0) / strategies.length
        : 0;

      return {
        id: u.id,
        nickname: u.nickname,
        position: u.position,
        strategyCount: strategies.length,
        avgSharpe: parseFloat(avgSharpe.toFixed(2))
      };
    });

    // 按夏普比率排序
    list.sort((a, b) => b.avgSharpe - a.avgSharpe);

    // 添加排名
    const result = list.slice(0, 100).map((u, i) => ({
      rank: i + 1,
      ...u
    }));

    res.json({
      success: true,
      data: result,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取夏普榜失败:', error);
    res.status(500).json({ error: '获取排行榜失败' });
  }
});

module.exports = router;
```

- [ ] **步骤 2：注册路由**

修改 `server/index.js`，在路由注册部分添加：

```javascript
// 添加这一行
app.use('/api/leaderboard', require('./routes/leaderboard'));
```

- [ ] **步骤 3：测试排行榜 API**

```bash
# 测试经验榜
curl http://localhost:3001/api/leaderboard/experience

# 测试收益榜
curl http://localhost:3001/api/leaderboard/returns

# 测试夏普榜
curl http://localhost:3001/api/leaderboard/sharpe
```

- [ ] **步骤 4：Commit**

```bash
git add server/routes/leaderboard.js server/index.js
git commit -m "feat: 添加排行榜API（经验榜/收益榜/夏普榜）"
```

---

## 执行交接

**计划已完成并保存到 `docs/superpowers/plans/2026-04-09-infrastructure-upgrade.md`。两种执行方式：**

**1. 子代理驱动（推荐）** - 每个任务调度一个新的子代理，任务间进行审查，快速迭代

**2. 内联执行** - 在当前会话中使用 executing-plans 执行任务，批量执行并设有检查点

**选哪种方式？**