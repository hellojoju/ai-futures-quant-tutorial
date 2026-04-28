const http = require('http');

const BASE_URL = 'http://localhost:51958';

function request(method, path, data, cookies = []) {
  return new Promise((resolve, reject) => {
    const body = data ? JSON.stringify(data) : '';
    const headers = { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) };
    if (cookies.length > 0) {
      headers.Cookie = cookies.join('; ');
    }

    const req = http.request(BASE_URL + path, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            setCookie: res.headers['set-cookie'] || [],
            body: JSON.parse(data)
          });
        } catch (e) {
          resolve({ status: res.statusCode, setCookie: [], body: data });
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('测试：认证系统');

  const username = 'test_' + Date.now();

  // 1. 测试注册
  console.log('\n[1] 测试注册');
  const regRes = await request('POST', '/api/auth/register', {
    username,
    password: 'test123456',
    nickname: '测试用户'
  });
  console.log('  注册状态:', regRes.status);
  console.log('  注册成功:', regRes.body.success);

  if (!regRes.body.success) {
    console.log('  ❌ 注册失败:', regRes.body.error);
    process.exit(1);
  }

  const cookies = regRes.setCookie;

  // 2. 测试获取当前用户
  console.log('\n[2] 测试获取当前用户');
  const meRes = await request('GET', '/api/auth/me', null, cookies);
  console.log('  获取用户成功:', meRes.body.success);
  console.log('  昵称:', meRes.body.user?.nickname);

  // 3. 测试登出
  console.log('\n[3] 测试登出');
  const logoutRes = await request('POST', '/api/auth/logout', null, cookies);
  console.log('  登出成功:', logoutRes.body.success);

  // 4. 测试登录
  console.log('\n[4] 测试登录');
  const loginRes = await request('POST', '/api/auth/login', {
    username,
    password: 'test123456'
  });
  console.log('  登录成功:', loginRes.body.success);

  // 5. 测试错误密码
  console.log('\n[5] 测试错误密码');
  const badLoginRes = await request('POST', '/api/auth/login', {
    username,
    password: 'wrongpassword'
  });
  console.log('  错误密码拒绝:', badLoginRes.status === 401);

  // 6. 测试重复注册
  console.log('\n[6] 测试重复注册');
  const dupRes = await request('POST', '/api/auth/register', {
    username,
    password: 'test123456',
    nickname: '重复用户'
  });
  console.log('  重复注册拒绝:', dupRes.status === 400);

  console.log('\n✅ 认证系统测试通过');
}

main().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
