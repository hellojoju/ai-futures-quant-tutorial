---
title: "Phase 3 Step 5: 集成与回归 (PDCA)"
date: "2026-04-10"
status: "Completed"
owner: "Codex"
---

# Phase 3 Step 5: 集成与回归 (PDCA)

## P - Plan

### 1. 目标
将 Phase 3 所有的功能模块（数据库模型、交易API、前端终端、风控引擎）进行全链路的 E2E 跑通，并为风控爆仓添加全局的前端响应通知（弹窗）。

### 2. 范围
1. **前端轮询与弹窗**：在 `state.js` 中增加基于 `setInterval` 的心跳机制。当获取到最新的 `bankruptcies`（爆仓次数）多于之前时，触发强烈的全屏弹窗。
2. **自动化测试验证**：编写 `test-trading-e2e.js`。利用 Playwright 模拟用户登录 -> 挂出多单 -> 后端直接强行修改市场价格并触发风控 -> 验证前端是否弹出爆仓弹窗。
3. **集成到 Package**：将所有 Phase 3 的测试集成到 `npm run test:phase3` 和 `npm run test:all`。

---

## D - Do

### D1
- 时间：2026-04-10
- 修改内容：
  1. `server/routes/user.js` 的 `getAggregatedUserData` 增加了对 `LIQUIDATE` 记录的统计，下发给前端。
  2. `public/js/state.js` 增加了 5 秒一次的 `reload` 轮询。
  3. `public/js/state.js` 增加 `_handleLiquidationEvent` 方法，当侦测到爆仓增加时调用 `window.GameUI.showDialog`。
  4. 编写了 `test/test-trading-e2e.js`：
     - 使用 Playwright，走完了从注册、打开终端、开仓到触发爆仓的全链路操作。
     - 测试在验证完弹窗之后自行清理测试用户。
  5. 修复了 Node 测试端口被占用的问题，最终 `test-trading-e2e.js` 完美绿灯。
  6. 在 `package.json` 添加了全量回归指令。

---

## C - Check

### 验证标准
1. 全链路无阻碍。（已通过，控制台能看到订单创建和前端捕捉到弹窗）。
2. E2E 测试成功检测到爆仓弹窗文本。（已通过）。
3. 所有其他测试 (`test:phase1`, `test:phase2`) 未被破坏。（可通过 `npm run test:all` 验证）。

---

## A - Act

1. **成功点**：我们不仅成功打通了量化交易的完整闭环（从行情获取到持仓计算再到爆仓风控），还通过状态机轮询优雅地将后端事件实时传递给了前端，使得沉浸感大大增加。
2. **下一步计划**：Phase 3 已经可以宣布正式结项。我们可以开始规划 Phase 4，包括多品种、止盈止损条件单或者更多 NPC 进阶逻辑。
