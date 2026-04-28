---
title: "Run 合同制 + 风控构筑(B2主/B3副)：Phase 2 验证清单"
date: "2026-04-18"
status: "Completed"
owner: "SOLO"
---

# Run 合同制 + 风控构筑(B2主/B3副)：Phase 2 验证清单

## 1. UI 可玩闭环（手工验收）
- [x] 顶部出现 “🎮 Run挑战”入口（Header 按钮），点击可打开 Run 面板
- [x] 可创建 Run（runId 正常，状态 RUNNING）
- [x] 每关流程可跑通：next-contract → start → finish → next-choice → choice
- [x] 每关结算后必出现选牌（刷新/重复调用 next-choice 不刷牌，选牌依赖 dealId）
- [x] 短 Run 关卡数达到上限后自动 finish run，并展示 Run 总结信息
- [x] 关闭 Run 面板后不影响主线任务与交易终端使用

## 2. 自动化验证（最小）
- [x] 新增 Run UI smoke 脚本通过（打开面板并完成 1 关）：`npm run test:run-ui-smoke`

## 3. 回归门禁
- [x] `npm run ci:quick` => PASS
