#!/usr/bin/env node
/**
 * Module Sync Script
 * 将各章节 README 同步到 website HTML 页面
 */

const fs = require('fs');
const path = require('path');
const MarkdownProcessor = require('./lib/markdown-processor');

const MODULES = [
  // 阶段一：入门篇（01-13）
  { id: '01-futures-basics', title: '期货是什么', difficulty: 'beginner', prev: null, next: '02-market-participants' },
  { id: '02-market-participants', title: '市场参与者', difficulty: 'beginner', prev: '01-futures-basics', next: '03-hedging' },
  { id: '03-hedging', title: '套期保值', difficulty: 'beginner', prev: '02-market-participants', next: '04-trading-mechanism' },
  { id: '04-trading-mechanism', title: '交易核心机制', difficulty: 'beginner', prev: '03-hedging', next: '05-contracts' },
  { id: '05-contracts', title: '合约与换月', difficulty: 'beginner', prev: '04-trading-mechanism', next: '06-delivery' },
  { id: '06-delivery', title: '交割机制', difficulty: 'beginner', prev: '05-contracts', next: '07-trading-costs' },
  { id: '07-trading-costs', title: '交易成本', difficulty: 'beginner', prev: '06-delivery', next: '08-trading-hours' },
  { id: '08-trading-hours', title: '交易时间', difficulty: 'beginner', prev: '07-trading-costs', next: '09-futures-varieties' },
  { id: '09-futures-varieties', title: '期货品种全景', difficulty: 'beginner', prev: '08-trading-hours', next: '10-price-analysis' },
  { id: '10-price-analysis', title: '价格分析方法', difficulty: 'beginner', prev: '09-futures-varieties', next: '11-quant-intro' },
  { id: '11-quant-intro', title: '量化交易入门', difficulty: 'beginner', prev: '10-price-analysis', next: '12-research-reports' },
  { id: '12-research-reports', title: '研报与信息获取', difficulty: 'beginner', prev: '11-quant-intro', next: '13-ai-workflow' },
  { id: '13-ai-workflow', title: 'AI辅助交易流程', difficulty: 'beginner', prev: '12-research-reports', next: '14-ma-breakout' },

  // 阶段二：实践篇（14-21）
  { id: '14-ma-breakout', title: '均线突破策略', difficulty: 'intermediate', prev: '13-ai-workflow', next: '15-bollinger-band' },
  { id: '15-bollinger-band', title: '布林带策略', difficulty: 'intermediate', prev: '14-ma-breakout', next: '16-backtest-system' },
  { id: '16-backtest-system', title: '回测系统', difficulty: 'intermediate', prev: '15-bollinger-band', next: '17-parameter-optimization' },
  { id: '17-parameter-optimization', title: '参数优化', difficulty: 'intermediate', prev: '16-backtest-system', next: '18-real-trading' },
  { id: '18-real-trading', title: '实盘执行', difficulty: 'intermediate', prev: '17-parameter-optimization', next: '19-feedback-loop' },
  { id: '19-feedback-loop', title: '结果反馈与改进', difficulty: 'intermediate', prev: '18-real-trading', next: '20-multi-variety' },
  { id: '20-multi-variety', title: '多品种组合', difficulty: 'intermediate', prev: '19-feedback-loop', next: '21-python-automation' },
  { id: '21-python-automation', title: 'Python自动化', difficulty: 'intermediate', prev: '20-multi-variety', next: '22-fundamental-quant' },

  // 阶段三：进阶篇（22-29）
  { id: '22-fundamental-quant', title: '基本面量化', difficulty: 'advanced', prev: '21-python-automation', next: '23-risk-management' },
  { id: '23-risk-management', title: '风险管理', difficulty: 'advanced', prev: '22-fundamental-quant', next: '24-machine-learning' },
  { id: '24-machine-learning', title: '机器学习应用', difficulty: 'advanced', prev: '23-risk-management', next: '25-auto-trading-system' },
  { id: '25-auto-trading-system', title: '自动化交易系统', difficulty: 'advanced', prev: '24-machine-learning', next: '26-strategy-optimization' },
  { id: '26-strategy-optimization', title: '策略优化进阶', difficulty: 'advanced', prev: '25-auto-trading-system', next: '27-performance-analysis' },
  { id: '27-performance-analysis', title: '实盘数据分析', difficulty: 'advanced', prev: '26-strategy-optimization', next: '28-cta-strategies' },
  { id: '28-cta-strategies', title: 'CTA策略精讲', difficulty: 'advanced', prev: '27-performance-analysis', next: '29-arbitrage' },
  { id: '29-arbitrage', title: '套利策略', difficulty: 'advanced', prev: '28-cta-strategies', next: '30-api-trading' },

  // 阶段四：专业篇（30-36）
  { id: '30-api-trading', title: '程序化交易接口', difficulty: 'expert', prev: '29-arbitrage', next: '31-high-frequency' },
  { id: '31-high-frequency', title: '高频交易基础', difficulty: 'expert', prev: '30-api-trading', next: '32-quant-research' },
  { id: '32-quant-research', title: '量化研究方法', difficulty: 'expert', prev: '31-high-frequency', next: '33-ai-deep-application' },
  { id: '33-ai-deep-application', title: 'AI深度应用', difficulty: 'expert', prev: '32-quant-research', next: '34-career-path' },
  { id: '34-career-path', title: '职业发展路径', difficulty: 'expert', prev: '33-ai-deep-application', next: '35-trading-discipline' },
  { id: '35-trading-discipline', title: '交易纪律与心态', difficulty: 'expert', prev: '34-career-path', next: '36-conclusion' },
  { id: '36-conclusion', title: '总结与展望', difficulty: 'expert', prev: '35-trading-discipline', next: 'appendix-varieties' },

  // 附录
  { id: 'appendix-varieties', title: '品种速查表', difficulty: 'beginner', prev: '36-conclusion', next: 'appendix-prompts' },
  { id: 'appendix-prompts', title: 'Prompt模板', difficulty: 'beginner', prev: 'appendix-varieties', next: 'appendix-python-libs' },
  { id: 'appendix-python-libs', title: 'Python库参考', difficulty: 'beginner', prev: 'appendix-prompts', next: 'appendix-cases' },
  { id: 'appendix-cases', title: '实战案例', difficulty: 'intermediate', prev: 'appendix-python-libs', next: null }
];

const REPO_ROOT = path.join(__dirname, '..');

function syncModules() {
  console.log('🔄 Syncing modules...\n');

  const processor = new MarkdownProcessor();
  const templatePath = path.join(REPO_ROOT, 'templates', 'layout.html');

  if (!fs.existsSync(templatePath)) {
    console.log('  ⚠️  Template not found, creating default...');
    return;
  }

  const template = fs.readFileSync(templatePath, 'utf-8');
  let processed = 0;
  let skipped = 0;

  for (const module of MODULES) {
    const readmePath = path.join(REPO_ROOT, module.id, 'README.md');
    const outputDir = path.join(REPO_ROOT, 'website', 'content');
    const outputPath = path.join(outputDir, `${module.id}.html`);

    if (!fs.existsSync(readmePath)) {
      console.log(`  ⚠️  ${module.id}: README.md not found, skipping`);
      skipped++;
      continue;
    }

    // 确保输出目录存在
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    console.log(`  📄 Processing ${module.id}...`);

    const content = fs.readFileSync(readmePath, 'utf-8');
    const { frontmatter, body, toc } = processor.process(content);

    const title = `${module.title} - AI + 期货量化交易教程`;
    const navButtons = generateNavButtons(module);
    const tocHtml = generateTocHtml(toc);

    const tocSidebar = toc.length > 0 ? `
      <aside class="sidebar-toc">
        <div class="sidebar-toc-inner">
          <h3>📑 目录</h3>
          ${generateTocHtml(toc)}
        </div>
      </aside>
    ` : '';

    const articleContent = `
      <div class="layout-wrapper">
        ${tocSidebar}
        <div class="main-content">
          <article>
            <nav class="breadcrumb">
              <a href="/index.html">首页</a> / <a href="/content/modules.html">教程</a> / ${module.title}
            </nav>

            <div class="meta">
              <span class="badge badge-${module.difficulty}">
                ${module.difficulty === 'beginner' ? '🟢 初级' : module.difficulty === 'intermediate' ? '🟡 中级' : module.difficulty === 'advanced' ? '🔴 高级' : '🔵 专家'}
              </span>
            </div>

            <div class="content">
              ${body}
            </div>

            ${navButtons}
          </article>
        </div>
      </div>
    `;

    const html = template
      .replace(/\{\{title\}\}/g, title)
      .replace(/\{\{description\}\}/g, `学习期货量化交易 ${module.title} 的完整教程`)
      .replace(/\{\{content\}\}/g, articleContent);

    fs.writeFileSync(outputPath, html);
    processed++;
    console.log(`     ✓ ${outputPath}`);
  }

  console.log(`\n✅ Sync complete: ${processed} modules processed, ${skipped} skipped`);
}

function generateTocHtml(toc) {
  if (toc.length === 0) return '';

  let html = '<ul class="toc-list">';
  for (const heading of toc) {
    const levelClass = `toc-h${heading.level}`;
    html += `<li class="toc-item ${levelClass}"><a href="#${heading.id}">${heading.text}</a></li>`;
  }
  html += '</ul>';
  return html;
}

function generateNavButtons(module) {
  const prevLink = module.prev
    ? `<a href="/content/${module.prev}.html">← ${MODULES.find(m => m.id === module.prev).title}</a>`
    : '<span></span>';

  const nextLink = module.next
    ? `<a href="/content/${module.next}.html">${MODULES.find(m => m.id === module.next).title} →</a>`
    : '<span></span>';

  return `
    <div class="nav-buttons">
      ${prevLink}
      ${nextLink}
    </div>
  `;
}

syncModules();