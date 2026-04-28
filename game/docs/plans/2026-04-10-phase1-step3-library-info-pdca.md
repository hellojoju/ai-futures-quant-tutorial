# Phase 1 Step 3：资料室信息查询入口（PDCA 任务单）

> 任务类型：玩法信息层接入 / 决策支持能力建设  
> 对应主计划：`docs/plans/2026-04-10-project-master-plan-pdca.md` Phase 1  
> 对应实施手册：`docs/plans/2026-04-10-phase1-implementation-playbook.md` Step 3

**日期：** 2026-04-10  
**状态：** `Completed (P/D/C/A Closed)`

---

## P - Plan

### 1. 目标

让玩家在资料室可直接查询合约规则、手续费和风险提示，形成“查资料 -> 决策”的可玩链路。

### 2. 本轮范围

1. `server/routes/market.js`：新增资料检索接口
2. `public/js/api.js`：新增资料检索 API 封装
3. `public/js/scenes/library-scene.js`：信息屏改为可查询信息终端
4. `public/css/scenes.css`：新增资料终端面板样式

### 3. 非目标

1. 不做任务 runtime 与 postmortem（Step 4）
2. 不做复杂知识库管理后台
3. 不做多语言与全文检索

### 4. 设计约束

1. 保持资料室原有教程/测验功能不回归
2. 信息终端必须支持按品种切换查看
3. API 异常时展示降级文案，不阻断场景使用

---

## D - Do（执行记录）

### D1

- 时间：2026-04-10 09:54 - 10:06
- 改动文件：
  - `server/routes/market.js`
  - `public/js/api.js`
  - `public/js/scenes/library-scene.js`
  - `public/css/scenes.css`
- 完成内容：
  - 新增 `GET /api/market/library`，支持 `code` 查询参数，返回合约规则/手续费/风险提示。
  - `GameAPI` 新增 `getLibraryInfo()`。
  - 资料室信息屏升级为“资料检索终端”，支持：
    - 按品种切换（优先展示当日机会相关品种）
    - 按分类切换（全部/合约规则/手续费/风险提示）
    - 展示该品种实时快照与关联机会提示
  - 新增资料终端样式，适配窄屏单列布局。
- 偏差：
  - 原“新闻快照”被升级为“信息终端”，交互范围扩大。
- 处理方式：
  - 保留教程与测验入口不变，确保资料室原功能无回归。

---

## C - Check（验证）

### 1. 功能验证

1. `GET /api/market/library` 返回合约/手续费/风险数据
2. 资料室信息屏可打开信息终端面板
3. 可切换品种并看到内容变化
4. 可按分类查看（全部/合约/手续费/风险）

### 2. 回归验证

1. 资料室教程入口可用
2. 资料室测验入口可用
3. 工位 marketDay 卡片不回归

### 3. 验收标准（DoD）

1. Step 3 输出项可见且可操作
2. 无阻塞级回归
3. 文档与交接看板更新完成

### 4. 验证记录（2026-04-10 10:07）

1. 语法验证：
   - `node --check server/routes/market.js`
   - `node --check public/js/api.js`
   - `node --check public/js/scenes/library-scene.js`
   - 结果：Pass
2. API 验证：
   - `GET /api/market/library` 返回 contracts=5/fees=5/risks=4
   - `GET /api/market/library?code=RB` 返回 `selectedCode=RB` 且合约/费用过滤生效
   - 结果：Pass
3. 前端自动化验证（Playwright）：
   - 资料室可打开 `.library-terminal`
   - 可显示品种按钮、合约卡、风险卡
   - 切换到“手续费”分类后仅显示费用卡（风险卡为 0）
   - 结果：Pass
4. 回归验证：
   - 资料室教程入口仍可用（Pass）
   - 资料室测验入口仍可用（Pass）
   - 工位 marketDay 卡片仍可见（Pass）

---

## A - Act（复盘）

> 验证后填写。

1. 成功点：
   - 资料室从“静态看行情”升级为“可检索决策支持终端”，已形成明确玩法差异。
2. 风险遗留：
   - 当前资料库为内置配置，尚未与真实交易所规则源同步。
3. 下一步建议：
   - 进入 Step 4（quest runtime + postmortem）打通“执行 -> 复盘”闭环。
