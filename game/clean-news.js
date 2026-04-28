const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function clean() {
  const res = await prisma.news.deleteMany({
    where: { title: { startsWith: '测试新闻' } }
  });
  console.log('清理了', res.count, '条测试数据');
  await prisma.$disconnect();
}
clean();
