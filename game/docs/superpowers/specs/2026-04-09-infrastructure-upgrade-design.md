# 游戏基础设施升级设计规格

> **设计日期：** 2026-04-09
> **项目：** 量化交易养成游戏基础设施升级
> **演进路径：** 个人使用 → 内部培训 → 公开游戏 → 商业产品

---

## 一、设计决策

### 1.1 项目定位
- **当前阶段：** 个人使用
- **目标：** 先能用起来，同时充分考虑未来扩展性
- **数据源：** 免费公开API（新浪/东方财富）

### 1.2 后台服务架构
- **方案：** 独立 Worker 进程
- **理由：** 解耦、可扩展、无需引入Redis、pm2管理
- **演进：** 1个Worker起步 → 多Worker → 任务队列

### 1.3 用户体系
- **方案：** 简单密码登录
- **实现：** 用户名 + 密码，bcrypt加密，Session管理
- **演进：** 本地识别 → 简单登录 → JWT认证

### 1.4 排行榜系统
| 榜单 | 排名依据 | 解锁阶段 |
|------|----------|----------|
| 经验榜 | 累计经验值 | 学徒 |
| 收益榜 | 策略累计收益率 | 交易员+ |
| 夏普榜 | 策略夏普比率 | 策略师+ |

### 1.5 首页设计
- **风格：** 金融科技风（深色背景、数据流动、蓝绿光效）
- **元素：** Logo、游戏名称、开始按钮、登录注册、版本信息
- **流程：** 首页 → 登录 → 进入游戏场景

### 1.6 数据存储
- **方案：** SQLite + Prisma ORM
- **理由：** 可靠、ORM抽象层方便未来迁移到PostgreSQL
- **迁移成本：** 改配置文件即可

---

## 二、系统架构

```
┌─────────────────────────────────────────────────────────┐
│                      前端 (Vanilla JS)                   │
├─────────────────────────────────────────────────────────┤
│  游戏首页    │   场景界面    │   排行榜    │   登录注册   │
│ (新增)       │   (已有)      │  (新增)     │   (新增)     │
└─────────────────────────────────────────────────────────┘
                           ↓ API
┌─────────────────────────────────────────────────────────┐
│                   主服务 (Express)                       │
│  用户API │ 任务API │ 交易API │ 策略API │ 排行榜API(新增) │
└─────────────────────────────────────────────────────────┘
         ↓                           ↓
┌──────────────────┐      ┌──────────────────────────────┐
│  数据层(升级)     │      │     Worker进程(新增)          │
│  SQLite+Prisma   │      │  行情同步 │ 指标计算 │ 事件检测 │
└──────────────────┘      └──────────────────────────────┘
                                    ↓
                         ┌──────────────────┐
                         │  免费行情API      │
                         │ (新浪/东方财富)   │
                         └──────────────────┘
```

---

## 三、新增模块详情

### 3.1 游戏首页
- 深色金融科技风格背景
- 游戏Logo + 名称（"量化交易养成"）
- "开始游戏"按钮
- 登录/注册入口
- 版本号显示

### 3.2 用户认证系统
- 注册：用户名、密码、昵称
- 登录：用户名 + 密码
- 密码：bcrypt加密存储
- 会话：express-session管理
- 权限：登录后才能进入游戏

### 3.3 排行榜系统
- 经验榜：显示前100名，按经验值降序
- 收益榜：显示前100名，按累计收益率降序
- 夏普榜：显示前100名，按策略夏普比率降序
- 分阶段解锁显示
- 实时更新（每分钟刷新）

### 3.4 数据层升级
- SQLite数据库文件：`data/game.db`
- Prisma Schema定义
- 迁移脚本
- 数据迁移（现有JSON → SQLite）

### 3.5 行情数据Worker
- 独立进程，pm2管理
- 定时任务：每分钟拉取行情
- 数据存储：K线历史表
- 技术指标计算：MA、MACD、RSI等
- 事件检测：涨跌超阈值触发支线任务

---

## 四、数据库设计

### 4.1 表结构

```prisma
// 用户表
model User {
  id          String   @id @default(uuid())
  username    String   @unique
  password    String   // bcrypt加密
  nickname    String
  position    String   @default("apprentice") // 职位
  level       Int      @default(1)
  experience  Int      @default(0)
  createdAt   DateTime @default(now())
  lastLoginAt DateTime @default(now())
  
  tasks       Task[]
  trades      Trade[]
  strategies  Strategy[]
  achievements Achievement[]
}

// 任务表
model Task {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  name        String
  description String?
  status      String   @default("pending") // pending, in_progress, completed
  type        String   @default("main")    // main, side
  createdAt   DateTime @default(now())
  completedAt DateTime?
}

// 交易记录表
model Trade {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  code        String   // 品种代码
  direction   String   // long, short
  quantity    Float
  price       Float
  pnl         Float    @default(0)
  status      String   @default("closed") // open, closed
  createdAt   DateTime @default(now())
  closedAt    DateTime?
}

// 策略表
model Strategy {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  name        String
  code        String
  template    String?
  returns     Float    @default(0)
  sharpe      Float    @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

// 成就表
model Achievement {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  type        String   // title, badge
  name        String
  earnedAt    DateTime @default(now())
}

// K线数据表
model Kline {
  id          String   @id @default(uuid())
  code        String   // 品种代码
  open        Float
  high        Float
  low         Float
  close       Float
  volume      Float
  timestamp   DateTime @unique
  createdAt   DateTime @default(now())
  
  @@index([code, timestamp])
}

// 技能表
model Skill {
  id          String   @id @default(uuid())
  userId      String
  skillId     String   // 技能节点ID
  branch      String   // technical, fundamental, arbitrage, ml
  level       String   // basic, intermediate, advanced, expert
  unlocked    Boolean  @default(false)
  unlockedAt  DateTime?
  
  @@unique([userId, skillId])
}
```

---

## 五、API设计

### 5.1 认证API
| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/auth/register` | POST | 注册用户 |
| `/api/auth/login` | POST | 登录 |
| `/api/auth/logout` | POST | 登出 |
| `/api/auth/me` | GET | 获取当前用户 |

### 5.2 排行榜API
| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/leaderboard/experience` | GET | 经验榜 |
| `/api/leaderboard/returns` | GET | 收益榜 |
| `/api/leaderboard/sharpe` | GET | 夏普榜 |

---

## 六、实现阶段

### 阶段1：基础补全（P0）
1. 数据层升级 - SQLite + Prisma
2. 用户认证系统 - 登录注册
3. 游戏首页 - 首页UI
4. 行情数据Worker - 真实数据

### 阶段2：核心玩法（P1）
1. 排行榜系统
2. 主线任务内容设计

### 阶段3：体验完善（P2）
1. 晋升面试系统
2. 破产保护机制
3. UI动效打磨

---

## 七、技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Vanilla JavaScript, CSS |
| 后端 | Node.js, Express |
| 数据库 | SQLite, Prisma ORM |
| 认证 | express-session, bcrypt |
| 后台服务 | node-cron, pm2 |
| 行情数据 | 新浪财经API |

---

*本规格文档用于指导量化交易养成游戏基础设施升级的实现*