// 简单的API诊断脚本，不依赖Playwright
const http = require('http');

console.log('=== 测试前端到API的连接 ===\n');

// 测试1: 获取HTML页面
function test1() {
  return new Promise((resolve) => {
    console.log('测试1: 获取HTML页面...');
    http.get('http://localhost:3001/', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`  状态码: ${res.statusCode}`);
        console.log(`  Content-Type: ${res.headers['content-type']}`);
        console.log(`  HTML长度: ${data.length} bytes`);
        console.log(`  包含 #app: ${data.includes('id="app"')}`);
        console.log(`  包含 api.js: ${data.includes('js/api.js')}`);
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  错误: ${e.message}`);
      resolve();
    });
  });
}

// 测试2: 获取API用户数据
function test2() {
  return new Promise((resolve) => {
    console.log('\n测试2: 获取 /api/user...');
    http.get('http://localhost:3001/api/user', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`  状态码: ${res.statusCode}`);
        console.log(`  Content-Type: ${res.headers['content-type']}`);
        try {
          const json = JSON.parse(data);
          console.log(`  JSON解析成功`);
          console.log(`  isNew: ${json.isNew}`);
          console.log(`  data.id: ${json.data?.id}`);
          console.log(`  data.user.name: ${json.data?.user?.name}`);
        } catch (e) {
          console.log(`  JSON解析失败: ${e.message}`);
        }
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  错误: ${e.message}`);
      resolve();
    });
  });
}

// 测试3: 获取JS文件
function test3() {
  return new Promise((resolve) => {
    console.log('\n测试3: 获取 api.js...');
    http.get('http://localhost:3001/js/api.js', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`  状态码: ${res.statusCode}`);
        console.log(`  Content-Type: ${res.headers['content-type']}`);
        console.log(`  JS长度: ${data.length} bytes`);
        console.log(`  包含 GameAPI: ${data.includes('window.GameAPI')}`);
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  错误: ${e.message}`);
      resolve();
    });
  });
}

// 测试4: 获取CSS文件
function test4() {
  return new Promise((resolve) => {
    console.log('\n测试4: 获取 game.css...');
    http.get('http://localhost:3001/css/game.css', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`  状态码: ${res.statusCode}`);
        console.log(`  Content-Type: ${res.headers['content-type']}`);
        console.log(`  CSS长度: ${data.length} bytes`);
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  错误: ${e.message}`);
      resolve();
    });
  });
}

// 测试5: 获取健康检查
function test5() {
  return new Promise((resolve) => {
    console.log('\n测试5: 获取 /api/health...');
    http.get('http://localhost:3001/api/health', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`  状态码: ${res.statusCode}`);
        console.log(`  响应: ${data}`);
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  错误: ${e.message}`);
      resolve();
    });
  });
}

// 运行所有测试
async function runAll() {
  await test1();
  await test2();
  await test3();
  await test4();
  await test5();
  console.log('\n=== 所有测试完成 ===');
}

runAll();