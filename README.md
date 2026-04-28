# AI + 期货量化交易教程

从零到专业的期货量化交易中文教程，涵盖期货交易基础、量化投资原理、AI 辅助量化工作流，以及一个配套的互动学习游戏。

## 项目结构

```
├── website/          # 教程网站（静态 HTML）
├── game/             # 量化交易互动学习游戏
├── 01-futures-basics/        # 教程章节：期货基础
├── 02-market-participants/   # 教程章节：市场参与者
├── ...                         # 更多章节
└── docs/             # 项目文档
```

## 快速开始

### 教程网站

```bash
npm run serve
# 或
cd website && python3 -m http.server 8080
```

### 量化游戏

```bash
cd game
npm install
npm run start
```

游戏包含交易场景模拟、实时行情、NPC 导师、策略构建等互动环节，配合教程章节边学边练。

## 教程大纲

- **期货基础**：合约机制、市场参与者、交易成本、交割流程
- **量化入门**：Python 自动化、数据获取、回测系统、参数优化
- **策略开发**：MA 突破、布林带、CTA 策略、套利策略
- **AI 应用**：AI 辅助研究、论文复现、因子挖掘
- **实战进阶**：实盘交易、风控管理、多策略组合、API 交易

## 技术栈

- **教程网站**：HTML/CSS/JS + Node.js 构建脚本
- **游戏**：Prisma + Express.js + Vanilla JS 前端
- **回测**：Python + Pandas

## License

MIT
