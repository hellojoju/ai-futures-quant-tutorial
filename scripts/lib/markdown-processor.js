/**
 * Markdown Processor
 * 处理 Markdown 文件，提取 frontmatter，生成 HTML
 */

const fs = require('fs');
const path = require('path');

class MarkdownProcessor {
  constructor() {
    this.rules = [
      { pattern: /^### (.+)$/gm, replacement: '<h3>$1</h3>' },
      { pattern: /^## (.+)$/gm, replacement: '<h2 id="$1">$1</h2>' },
      { pattern: /^# (.+)$/gm, replacement: '<h1>$1</h1>' },
      { pattern: /\*\*(.+?)\*\*/g, replacement: '<strong>$1</strong>' },
      { pattern: /\*(.+?)\*/g, replacement: '<em>$1</em>' },
      { pattern: /```(\w+)?\n([\s\S]*?)```/g, replacement: '<pre><code class="language-$1">$2</code></pre>' },
      { pattern: /`([^`]+)`/g, replacement: '<code>$1</code>' },
      { pattern: /\[([^\]]+)\]\(([^)]+)\)/g, replacement: '<a href="$2">$1</a>' },
      { pattern: /^> (.+)$/gm, replacement: '<blockquote>$1</blockquote>' },
      { pattern: /^- (.+)$/gm, replacement: '<li>$1</li>' },
      { pattern: /^\d+\. (.+)$/gm, replacement: '<li>$1</li>' },
      { pattern: /^---$/gm, replacement: '<hr>' },
      { pattern: /\n\n/g, replacement: '</p><p>' },
    ];
  }

  process(content) {
    const { frontmatter, body } = this.parseFrontmatter(content);
    const cleanBody = this.removeTocSection(body);
    const html = this.toHtml(cleanBody);
    const toc = this.generateToc(body);

    return {
      frontmatter,
      body: html,
      toc
    };
  }

  removeTocSection(body) {
    return body.replace(/^## 目录\s*\n((?:\d+\.\s*\[.+?\]\(#.+?\)\s*\n)+)\s*---\s*\n/gm, '');
  }

  parseFrontmatter(content) {
    const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);

    if (!match) {
      return { frontmatter: {}, body: content };
    }

    const yamlContent = match[1];
    const body = match[2];
    const frontmatter = {};

    for (const line of yamlContent.split('\n')) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.slice(0, colonIndex).trim();
        let value = line.slice(colonIndex + 1).trim();
        value = value.replace(/^["']|["']$/g, '');
        frontmatter[key] = value;
      }
    }

    return { frontmatter, body };
  }

  toHtml(markdown) {
    let html = markdown;

    // 保护代码块
    const codeBlocks = [];
    const CODEBLOCK_PREFIX = '\x00CB';
    const CODEBLOCK_SUFFIX = 'CB\x00';

    html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
      const index = codeBlocks.length;
      codeBlocks.push({ lang: lang || '', code: code });
      return CODEBLOCK_PREFIX + index + CODEBLOCK_SUFFIX;
    });

    // 处理表格
    html = this.processTables(html);

    // 保护内联代码
    const inlineCodes = [];
    html = html.replace(/`([^`]+?)`(?!`)/g, (match, code) => {
      if (code.includes(CODEBLOCK_PREFIX) || code.includes(CODEBLOCK_SUFFIX)) {
        return match;
      }
      const index = inlineCodes.length;
      inlineCodes.push(code);
      return `\x00IC${index}IC\x00`;
    });

    // 处理标题
    html = html.replace(/^#### (.+)$/gm, (m, text) => {
      const cleanText = text.replace(/\*\*/g, '');
      const id = this.slugify(cleanText);
      return `<h4 id="${id}">${text}</h4>`;
    });
    html = html.replace(/^### (.+)$/gm, (m, text) => {
      const cleanText = text.replace(/\*\*/g, '');
      const id = this.slugify(cleanText);
      return `<h3 id="${id}">${text}</h3>`;
    });
    html = html.replace(/^## (.+)$/gm, (m, text) => {
      const cleanText = text.replace(/\*\*/g, '');
      const id = this.slugify(cleanText);
      return `<h2 id="${id}">${text}</h2>`;
    });
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    // 处理链接
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

    // 粗体和斜体
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // 引用
    html = html.replace(/^(>.*\n?)+/gm, (match) => {
      const lines = match.trim().split('\n').map(line => {
        const content = line.replace(/^> ?/, '');
        return content === '' ? '' : content;
      }).join('\n');
      const cleanLines = lines.replace(/\n\s*\n/g, '\n').trim();
      return `<blockquote>${cleanLines}</blockquote>`;
    });

    html = html.replace(/^>\s*$/gm, '');

    // 列表
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

    // 水平线
    html = html.replace(/^---$/gm, '<hr>');

    // 恢复内联代码
    inlineCodes.forEach((code, index) => {
      html = html.split(`\x00IC${index}IC\x00`).join(`<code>${this.escapeHtml(code)}</code>`);
    });

    html = html.replace(/TABLEPIPEMARKER/g, '|');

    // 处理列表包装
    html = html.replace(/(<li>(?:(?!<li>|<\/li>).)*<\/li>\s*)+/gs, (match) => {
      return `<ul>${match}</ul>`;
    });

    // 段落处理
    html = this.processParagraphs(html);

    // 恢复代码块
    for (let i = 0; i < codeBlocks.length; i++) {
      const placeholder = CODEBLOCK_PREFIX + i + CODEBLOCK_SUFFIX;
      const block = codeBlocks[i];
      let codeHtml;
      if (block.lang === 'mermaid') {
        codeHtml = `<div class="mermaid">${block.code}</div>`;
      } else {
        codeHtml = `<pre><code class="language-${block.lang}">${this.escapeHtml(block.code)}</code></pre>`;
      }
      html = html.split(placeholder).join(codeHtml);
    }

    // 处理徽章
    html = this.processBadges(html);

    return html;
  }

  processParagraphs(html) {
    const blockPattern = /(<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>|<blockquote>[\s\S]*?<\/blockquote>|<hr>|<ul>[\s\S]*?<\/ul>|<table>[\s\S]*?<\/table>|\x00CB\d+CB\x00)/g;

    const parts = html.split(blockPattern);
    let result = [];

    for (const part of parts) {
      if (part.match(blockPattern)) {
        result.push(part);
      } else if (part.trim() === '') {
        continue;
      } else {
        const lines = part.split(/\n\n+/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('<')) {
            result.push(`<p>${trimmed}</p>`);
          } else if (trimmed) {
            result.push(trimmed);
          }
        }
      }
    }

    return result.join('\n');
  }

  escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  processTables(html) {
    const tableRegex = /(\|.+\|[\n\r]+\|[-:| ]+\|[\n\r]+(?:\|.+\|[\n\r]*)+)/g;

    return html.replace(tableRegex, (match) => {
      const lines = match.trim().split('\n').filter(l => l.trim());
      if (lines.length < 2) return match;

      const protectedLines = lines.map(line => {
        return line.replace(/`([^`]+)`/g, (m, code) => {
          const unescapedCode = code.replace(/\\\|/g, '|');
          const protectedCode = unescapedCode.replace(/\|/g, 'TABLEPIPEMARKER');
          return '`' + protectedCode + '`';
        });
      });

      const headerCells = protectedLines[0].split('|').filter(c => c.trim());
      const bodyLines = protectedLines.slice(2);

      let table = '<table>\n<thead>\n<tr>\n';
      for (const cell of headerCells) {
        table += `<th>${cell.trim()}</th>\n`;
      }
      table += '</tr>\n</thead>\n<tbody>\n';

      for (const line of bodyLines) {
        const cells = line.split('|').filter(c => c.trim());
        table += '<tr>\n';
        for (const cell of cells) {
          table += `<td>${cell.trim()}</td>\n`;
        }
        table += '</tr>\n';
      }
      table += '</tbody>\n</table>\n';

      return table;
    });
  }

  processBadges(html) {
    html = html.replace(/🟢 \*\*初级\*\*/g, '<span class="badge badge-beginner">🟢 初级</span>');
    html = html.replace(/🟡 \*\*中级\*\*/g, '<span class="badge badge-intermediate">🟡 中级</span>');
    html = html.replace(/🔴 \*\*高级\*\*/g, '<span class="badge badge-advanced">🔴 高级</span>');
    html = html.replace(/🟢 \*\*Beginner\*\*/g, '<span class="badge badge-beginner">🟢 初级</span>');
    html = html.replace(/🟡 \*\*Intermediate\*\*/g, '<span class="badge badge-intermediate">🟡 中级</span>');
    html = html.replace(/🔴 \*\*Advanced\*\*/g, '<span class="badge badge-advanced">🔴 高级</span>');
    return html;
  }

  generateToc(body) {
    const headings = [];
    let cleanBody = body;
    cleanBody = cleanBody.replace(/```[\w]*\n[\s\S]*?```/g, '');

    const regex = /^(#{2,4})\s+(.+)$/gm;
    let match;

    while ((match = regex.exec(cleanBody)) !== null) {
      const hashes = match[1];
      const level = hashes.length;
      const text = match[2].replace(/\*\*/g, '');
      if (text === '目录') continue;
      headings.push({
        level,
        text,
        id: this.slugify(text)
      });
    }

    return headings;
  }

  slugify(text) {
    return text.toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}

module.exports = MarkdownProcessor;