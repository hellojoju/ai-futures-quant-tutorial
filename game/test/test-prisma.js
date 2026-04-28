const prisma = require('../server/utils/prisma');

async function main() {
  // 创建测试用户
  const user = await prisma.user.create({
    data: {
      username: 'test_user',
      password: 'test_hash',
      nickname: '测试用户'
    }
  });
  console.log('✓ 创建用户:', user.id);

  // 查询用户
  const found = await prisma.user.findUnique({
    where: { username: 'test_user' }
  });
  console.log('✓ 查询用户:', found?.nickname);

  // 删除测试用户
  await prisma.user.delete({ where: { id: user.id } });
  console.log('✓ 删除用户');

  await prisma.$disconnect();
  console.log('✅ Prisma 测试通过');
}

main().catch(e => {
  console.error('❌ 测试失败:', e);
  process.exit(1);
});
