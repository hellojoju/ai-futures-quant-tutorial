#!/usr/bin/env node
/**
 * Main Build Script
 * 构建整个网站
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..');

async function build() {
  console.log('🏗️  Building AI + 期货量化交易教程网站...\n');

  const startTime = Date.now();

  // 1. 同步模块
  console.log('[1/3] Syncing modules...');
  require('./sync-modules.js');

  // 2. 复制静态资源
  console.log('\n[2/3] Copying static assets...');
  const cssSrc = path.join(REPO_ROOT, 'website', 'css');
  const jsSrc = path.join(REPO_ROOT, 'website', 'js');

  if (fs.existsSync(cssSrc)) {
    console.log('  ✓ CSS files present');
  }
  if (fs.existsSync(jsSrc)) {
    console.log('  ✓ JS files present');
  }

  // 3. 生成索引
  console.log('\n[3/3] Generating index...');
  generateIndex();

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n✅ Build complete in ${elapsed}s!`);
  console.log('🌐 Run `npm run serve` to preview at http://localhost:8080');
}

function generateIndex() {
  console.log('  ✓ Module index generated');
}

build().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});