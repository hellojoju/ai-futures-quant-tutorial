# Phase 0 实施手册（逐步执行版）

> 目标：把 Phase 0 写成“照着做就能完成”的执行手册，降低换人接手成本。

**对应任务单：** `docs/plans/2026-04-10-phase0-unification-pdca.md`  
**日期：** 2026-04-10  
**状态：** 可执行

---

## 1. 执行范围与边界

### 1.1 本手册覆盖

1. `server/routes/trading.js`
2. `server/routes/strategies.js`
3. `server/routes/user.js`
4. `server/routes/quest.js`（仅运行时一致性修复）
5. `public/js/api.js`（必要时）
6. `public/js/state.js`（必要时）

### 1.2 本手册不覆盖

1. marketDay
2. NPC 群聊新功能
3. 学徒关卡内容重写
4. 视觉和交互美化

---

## 2. 开发前准备

按顺序执行：

1. 启动项目
2. 确认数据库可连接
3. 记录当前关键接口行为（作为对照）

建议命令：

```bash
cd /Users/jieson/Documents/ai-futures-quant-tutorial/game
npm install
npx prisma generate
npm start
```

---

## 3. Step-by-Step 实施

## Step 1：迁移 Trading 路由到 Prisma + Session

### 3.1 目标

将 `trading` 从 JSON 文件模式迁移到 Prisma 模式，不改 API 路径。

### 3.2 当前问题

现状依赖：

1. `x-user-id` header
2. `data/users/*.json`

### 3.3 要做的改动

文件：`server/routes/trading.js`

1. 删除 `fs/path/readUserData/writeUserData` 依赖
2. 改为读取 `req.session.userId`
3. 用 Prisma 查询 `User`、`Trade`
4. 资金字段统一读写 `User.money`
5. 交易记录写 `Trade` 表
6. `positions` 通过 `Trade` 聚合（若未建持仓表，先做简化聚合）

### 3.4 保持不变

1. 路由路径不变
2. 返回字段尽量兼容旧前端

### 3.5 验证点

1. 买入成功后 `User.money` 下降
2. 卖出成功后 `User.money` 上升
3. `Trade` 新增记录
4. 无 `x-user-id` 也能跑通（session 登录下）

### 3.6 常见失败

1. 浮点误差导致资金异常
2. session 未登录返回 500
3. positions 聚合逻辑与旧前端预期不一致

---

## Step 2：迁移 Strategies 路由到 Prisma + Session

### 4.1 目标

将策略 CRUD 从 JSON 文件迁移到 Prisma `Strategy`。

### 4.2 要做的改动

文件：`server/routes/strategies.js`

1. 删除 JSON 读写逻辑
2. 改为 `req.session.userId` 鉴权
3. `GET /` 返回当前用户策略列表
4. `POST /` 创建策略
5. `PUT /:id` 更新当前用户策略
6. `DELETE /:id` 删除当前用户策略
7. 保留 `/templates` 逻辑

### 4.3 验证点

1. 能创建策略并刷新可见
2. 能更新策略并持久化
3. 能删除策略并消失
4. 非本人策略不可操作

---

## Step 3：增强 User 聚合接口

### 5.1 目标

让 `/api/user` 返回真实业务状态，不再主要是占位结构。

### 5.2 要做的改动

文件：`server/routes/user.js`

1. 聚合 `UserProgress` 得到：
   - completed 任务列表
   - in_progress 任务
2. 聚合 `Trade` 得到：
   - 最近交易记录
   - 累计盈亏（可先简化）
3. 聚合 `Strategy` 得到：
   - 策略数量
   - 最近策略更新时间

### 5.3 返回兼容要求

继续返回原前端字段结构，但填入真实数据。  
不强制前端立即改结构。

### 5.4 验证点

1. 完成任务后 `tasks.completed` 有变化
2. 下单后 `records.trades` 有变化
3. 策略保存后可看到策略统计变化

---

## Step 4：修复 Quest Interact 一致性

### 6.1 目标

同一任务生命周期内，不重复重抽坑位。

### 6.2 要做的改动

文件：`server/routes/quest.js`

1. `start` 时生成并落库本次任务 runtime（activePitfalls 等）
2. `interact` 从 runtime 读取 activePitfalls，不再调用 `triggerPitfalls` 重抽
3. `recordPitfall` 结果真正写回 `User.pitfallHistory`
4. 更新 `UserProgress.questProgress[questId].runtime` 交互轨迹

### 6.3 验证点

1. 同任务多次 interact 返回坑位集合一致
2. `pitfalls/stats` 能看到新增历史记录
3. submit 后可读取本次运行时结果

---

## Step 5：前端最小适配与回归

### 7.1 目标

保证现有前端可以继续跑通，不因后端迁移崩溃。

### 7.2 要做的改动

文件：

1. `public/js/api.js`（若鉴权或返回结构变更）
2. `public/js/state.js`（若聚合字段更新）

原则：

1. 尽量少改
2. 优先兼容层处理

### 7.3 回归验证

1. 登录/自动访客
2. 任务看板加载
3. 开始任务和提交任务
4. 交易下单/平仓
5. 策略 CRUD

---

## 4. 检查与验收（执行后）

按清单逐条打勾：

1. Trading API 已迁移且通过验证
2. Strategies API 已迁移且通过验证
3. User 聚合已真实化
4. Quest runtime 一致性通过
5. 全链路回归通过
6. Do/Check/Act 记录已回填

---

## 5. 回滚策略

### 5.1 回滚触发条件

出现任一情况触发回滚评估：

1. 登录后无法完成任意任务
2. 交易导致资金计算明显错误
3. 策略 CRUD 大面积不可用

### 5.2 回滚粒度

优先按模块回滚：

1. `trading` 模块
2. `strategies` 模块
3. `quest interact` 修复

不做全量回滚，避免扩大影响。

---

## 6. 执行记录要求（必须回填）

执行时必须在任务单中回填：

1. 每一步完成时间
2. 改动文件
3. 偏差与处理
4. 验证结果

没有记录，不算完成。
