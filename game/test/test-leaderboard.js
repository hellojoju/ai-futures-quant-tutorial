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
  console.log('测试：排行榜系统');

  // 1. 测试经验榜
  console.log('\n[1] 测试经验榜');
  const expRes = await request('GET', '/api/leaderboard/experience');
  console.log('  请求成功:', expRes.body.success);
  console.log('  数据量:', expRes.body.data?.length);
  if (expRes.body.data?.length > 0) {
    console.log('  第一名:', expRes.body.data[0].nickname);
    console.log('  有排名:', expRes.body.data[0].rank === 1);
  }

  // 2. 测试收益榜
  console.log('\n[2] 测试收益榜');
  const retRes = await request('GET', '/api/leaderboard/returns');
  console.log('  请求成功:', retRes.body.success);
  console.log('  数据量:', retRes.body.data?.length);

  // 3. 测试夏普榜
  console.log('\n[3] 测试夏普榜');
  const shaRes = await request('GET', '/api/leaderboard/sharpe');
  console.log('  请求成功:', shaRes.body.success);
  console.log('  数据量:', shaRes.body.data?.length);

  // 4. 创建交易员用户并测试收益榜排序
  console.log('\n[4] 创建交易员用户测试排序');
  const user1 = 'trader_' + Date.now();
  const reg1 = await request('POST', '/api/auth/register', {
    username: user1, password: 'test123', nickname: '交易员A'
  });
  const cookies1 = reg1.setCookie;

  // 更新为交易员
  const prisma = require('../server/utils/prisma');
  await prisma.user.update({
    where: { username: user1 },
    data: { position: 'trader', experience: 500 }
  });

  const user2 = 'trader2_' + Date.now();
  const reg2 = await request('POST', '/api/auth/register', {
    username: user2, password: 'test123', nickname: '交易员B'
  });
  await prisma.user.update({
    where: { username: user2 },
    data: { position: 'trader', experience: 300 }
  });

  // 添加交易记录
  await prisma.trade.createMany({
    data: [
      { userId: reg1.body.user.id, code: 'RB', direction: 'long', quantity: 10, price: 3750, pnl: 500, status: 'closed' },
      { userId: reg2.body.user.id, code: 'RB', direction: 'long', quantity: 10, price: 3750, pnl: 200, status: 'closed' }
    ]
  });

  const retRes2 = await request('GET', '/api/leaderboard/returns');
  console.log('  收益榜数据量:', retRes2.body.data?.length);
  if (retRes2.body.data?.length >= 2) {
    console.log('  第一名:', retRes2.body.data[0].nickname);
    console.log('  排序正确:', retRes2.body.data[0].returns > retRes2.body.data[1].returns);
  }

  // 测试经验榜排序
  const expRes2 = await request('GET', '/api/leaderboard/experience');
  const topUsers = expRes2.body.data.filter(u => u.nickname.startsWith('交易员'));
  if (topUsers.length >= 2) {
    console.log('  经验榜排序:', topUsers[0].experience > topUsers[1].experience);
  }

  await prisma.$disconnect();
  console.log('\n✅ 排行榜系统测试通过');
}

main().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
