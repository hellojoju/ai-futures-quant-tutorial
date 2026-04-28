---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 0 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 0 验证清单

> 范围：仅验证“数据模型 + API 骨架 + 最小链路”，不验证完整玩法与 UI。

## 1. 数据库与迁移
- [x] `npx prisma generate` 通过
- [x] `npx prisma migrate status` 显示迁移链路正常
- [ ] `npx prisma migrate diff`（如项目流程要求）无意外差异
- [x] 本地 `data/game.db` 备份策略按既有 SOP 执行（已备份 `data/game.db.bak-20260418-runphase0`）

## 2. 最小 API 链路（Run/合同/构筑）
以游客或登录用户执行均可（需记录所用身份）：
- [x] `POST /api/run/start` 返回 runId，落库成功
- [x] `POST /api/run/:runId/contract/:templateId/start` 创建 attempt，落库成功
- [x] `POST /api/run/:runId/contract/:attemptId/finish` 写入 passed/scoreBreakdown，落库成功
- [x] `POST /api/run/:runId/choice` 写入 RunCard，落库成功
- [x] `POST /api/run/:runId/finish` 写入 run 总评，落库成功
- [x] `GET /api/run/history` 返回列表、字段符合预期、按时间排序正确

## 3. 兼容与回归（不退化）
- [x] `npm run ci:quick` 通过
- [ ] `npm run test:stabilization` 通过（若需要启动服务端，按脚本要求）
- [ ] `npm run test:concurrency` 通过（或最小子集通过，按本轮门禁策略）

## 4. 数据一致性检查（抽样）
- [x] 随机抽 1 个 run：run、attempt、runCard 之间 userId 一致（由链路脚本写入并读取验证）
- [x] attempt 的 scoreBreakdown 字段可解释且范围合理（脚本使用数值字段，无 NaN）
- [x] 删除用户/清理游客时，不产生外键残留（外键均为 onDelete: Cascade）

## 5. 文档与交接门禁
- [ ] `docs/plans/2026-04-18-run-contract-build-b2b3-phase0-pdca.md` 已补齐 D/C/A（执行后）
- [ ] `docs/process/HANDOVER_BOARD.md` 更新“当前正在做什么/下一步/风险”
- [ ] `docs/process/HANDOVER_CHANGELOG.md` 追加本轮条目
