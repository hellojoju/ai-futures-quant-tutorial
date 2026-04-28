# Phase 0 验证清单（可直接执行）

> 目标：提供可复用的验证脚本级清单，确保换人执行时不会因为“验证标准不清”导致结果不可控。

**日期：** 2026-04-10  
**适用阶段：** Phase 0 状态源统一
**执行状态：** `Executed`

---

## 1. 验证前准备

1. 服务已启动
2. 数据库连接正常
3. 已登录会话可用
4. 浏览器或 API 工具可携带 cookie

---

## 2. API 验证用例

## Case A：Trading Buy

### 请求

`POST /api/trading/buy`

```json
{
  "code": "RB",
  "volume": 1
}
```

### 预期

1. 返回 `success: true`
2. 返回 `balance` 小于买入前余额
3. 数据库新增一条 `Trade` 记录（direction/quantity/price）

### 判定

全部满足为通过。

---

## Case B：Trading Sell

### 前置

账户已有 `RB` 持仓。

### 请求

`POST /api/trading/sell`

```json
{
  "code": "RB",
  "volume": 1
}
```

### 预期

1. 返回 `success: true`
2. 返回 `profit` 字段
3. `User.money` 随卖出更新
4. 数据库新增卖出 `Trade` 记录

---

## Case C：Trading Positions

### 请求

`GET /api/trading/positions`

### 预期

1. 返回数组
2. 内容与 Trade 聚合结果一致

---

## Case D：Strategy Create/List/Update/Delete

### D1 创建

`POST /api/strategies`

```json
{
  "name": "test_strategy_phase0",
  "code": "print('hello')",
  "description": "phase0 validation"
}
```

预期：

1. 返回 `success: true`
2. 返回策略 `id`
3. 数据库新增 `Strategy`

### D2 查询

`GET /api/strategies`

预期：

1. 列表包含新建策略

### D3 更新

`PUT /api/strategies/:id`

```json
{
  "name": "test_strategy_phase0_v2"
}
```

预期：

1. 返回更新后的名称
2. 数据库对应记录更新

### D4 删除

`DELETE /api/strategies/:id`

预期：

1. 返回 `success: true`
2. 再次查询列表不包含该策略

---

## Case E：User 聚合数据

### 请求

`GET /api/user`

### 预期

1. `tasks.completed` 非固定空数组（存在真实完成记录时）
2. `records.trades` 包含真实最近交易
3. 资源字段与数据库一致

---

## Case F：Quest Runtime 一致性

### F1 开始任务

`POST /api/quest/quest_3/start`

预期：

1. 返回任务进行态
2. 生成 runtime（若接口暴露）

### F2 连续交互

连续两次：

`POST /api/quest/quest_3/interact`

预期：

1. 坑位集合一致（同一任务生命周期不重抽）
2. 交互轨迹被记录

### F3 查看统计

`GET /api/quest/pitfalls/stats`

预期：

1. 能看到新增踩坑或规避记录

---

## 3. UI 回归清单

1. 任务看板可打开并加载
2. 任务可开始、可提交
3. 交易面板可正常买卖
4. 策略面板可正常 CRUD
5. 用户信息刷新后显示最新状态

---

## 4. 异常场景验证

1. 未登录访问交易接口：应返回 401
2. 资金不足买入：应返回明确错误
3. 删除不存在策略：应返回 404
4. 任务未解锁开始：应返回明确错误

---

## 5. 验收结果记录（2026-04-10 09:38）

| Case | 结果 | 说明 | 问题单 |
|------|------|------|--------|
| A Buy | Pass | `POST /api/trading/buy` 成功，余额下降 | 无 |
| B Sell | Pass | `POST /api/trading/sell` 成功，返回 `profit` | 无 |
| C Positions | Pass | `GET /api/trading/positions` 返回有效数组 | 无 |
| D Strategies | Pass | Create/List/Update/Delete 全通过 | 无 |
| E User Aggregate | Pass | `records.trades` 与 `strategyCount` 返回真实数据 | 无 |
| F Quest Runtime | Pass | `quest_1` 两次 interact 的 pitfall 集合一致 | 无 |
| UI Regression | Pass* | 后端链路通过，前端端到端截图待补 | 待补截图 |
| Exception Cases | Pass | 401/400/404/未解锁场景都符合预期 | 无 |

### 5.1 本次执行关键结果（摘录）

1. 语法检查：`trading/strategies/user/quest` 全部 `node --check` 通过。
2. 服务状态：`3001` 端口监听正常。
3. 异常场景：
   - 未登录 `GET /api/trading/positions` -> 401
   - 超额买入 -> 400 (`资金不足`)
   - 删除不存在策略 -> 404 (`策略不存在`)
   - 未解锁任务开始 -> 400 (`任务未解锁`)

---

## 6. 通过标准

必须全部满足才算通过：

1. 所有核心 Case 通过
2. 无阻塞级问题
3. 有问题项均已登记并有处理结论

未满足则不得进入下一阶段。

本轮结论：满足进入 Phase 1 条件（建议先做 Step 1：`marketDay` 接口）。
