---
title: "Multi-user Prep Step 1: 会话边界与 SQLite 写安全 (PDCA)"
date: "2026-04-16"
status: "Completed"
owner: "Codex"
---

# Multi-user Prep Step 1: 会话边界与 SQLite 写安全 (PDCA)

## P - Plan

### 1. 目标
在不做完整多人重构的前提下，先把“单人可用版”升级为“多人演进可承接版”：
1. 认证入口和用户数据读取解耦（`auth` 负责建会话，`user` 只读当前用户）。
2. Session 基础安全策略对齐生产约束。
3. SQLite 写并发基础参数落地（WAL / busy_timeout / foreign_keys）。

### 2. 范围
1. 新增显式游客登录接口。
2. 关闭 `/api/user` 的隐式自动建号行为。
3. 前端状态初始化改为先建会话再拉用户。
4. Prisma 初始化增加 SQLite PRAGMA，服务启动前等待就绪。

### 3. 非目标
1. 本轮不做账号体系重构（第三方登录、组织/团队、权限模型）。
2. 本轮不做数据库迁移到 MySQL/PostgreSQL。
3. 本轮不做玩法层扩展。

---

## D - Do

### D1（后端认证与会话）
1. 新增 `POST /api/auth/guest`，显式创建游客账号并写入 session。
2. `register/login` 成功后走 session regenerate，降低会话固定风险。
3. `GET /api/user` 未登录统一返回 `401`，不再隐式创建游客。
4. Session Cookie 增加 `name/sameSite`，并按 `NODE_ENV` 控制 `secure`。

### D2（SQLite 并发写基础）
1. `server/utils/prisma.js` 增加 `$ready()` 初始化流程。
2. SQLite 模式下执行：
   - `PRAGMA journal_mode = WAL`
   - `PRAGMA busy_timeout = 5000`
   - `PRAGMA foreign_keys = ON`
3. 服务启动前等待 Prisma 就绪，避免冷启动阶段写链路抖动。

### D3（前端与测试同步）
1. `GameState.init()` 改为先调用 `/api/auth/guest`，再调用 `/api/user`。
2. API 请求错误对象补齐 `status`，便于前端精准兜底。
3. 稳定化 E2E 更新为先初始化游客会话再走主链路。

---

## C - Check

### 验证结果
1. `node --check` 通过（后端/前端/测试关键改动文件）。
2. API smoke：
   - 无 session 调用 `GET /api/user` -> `401`
   - `POST /api/auth/guest` -> `200`
   - 同一 cookie 下再次 `POST /api/auth/guest` -> `200 + isNew=false`
   - 再次 `GET /api/user` -> `200`
3. `npm run test:stabilization` 通过（任务主链路、晋升、场景入口均正常）。

---

## A - Act

### 当前结论
1. 认证边界已清晰：创建会话与读取用户状态职责分离。
2. SQLite 基础写安全已就位，能支撑下一步多人化前置改造。
3. 当前版本保持“仍可个人使用”，且不阻塞后续多用户演进。

### 下一步
1. Step 2：定义多用户数据边界（账号、资料、进度、会话元信息）与迁移策略。
2. Step 3：补并发写防抖策略（热点写节流、关键接口幂等约束、冲突回滚策略）。
3. Step 4：建立多用户最小回归脚本（并发登录、并发下单、并发任务提交）。
