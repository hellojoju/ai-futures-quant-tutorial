const prisma = require('../server/utils/prisma');
const { runCleanup } = require('../server/services/guest-cleaner');

function buildGuestUsername() {
  return `guest_cleanup_${Date.now().toString(36)}_${Math.random().toString(16).slice(2, 8)}`;
}

async function main() {
  const now = Date.now();
  const old = new Date(now - 10 * 24 * 60 * 60 * 1000);

  const recentGuest = await prisma.user.create({
    data: {
      username: buildGuestUsername(),
      password: '',
      nickname: '最近游客',
      lastLoginAt: new Date()
    }
  });

  const staleGuest = await prisma.user.create({
    data: {
      username: buildGuestUsername(),
      password: '',
      nickname: '过期游客',
      lastLoginAt: old
    }
  });

  await prisma.userProgress.create({
    data: { userId: staleGuest.id, questProgress: { quests: ['quest_1'] } }
  });

  const normalUser = await prisma.user.create({
    data: {
      username: `user_cleanup_${Date.now().toString(36)}`,
      password: 'hashed',
      nickname: '正式用户',
      lastLoginAt: old
    }
  });

  const result = await runCleanup({ ttlDays: 7 });
  console.log(`🧪 cleanup result: deleted=${result.deleted}`);

  const staleAfter = await prisma.user.findUnique({ where: { id: staleGuest.id } });
  const progressAfter = await prisma.userProgress.findUnique({ where: { userId: staleGuest.id } });
  if (staleAfter || progressAfter) {
    throw new Error(`过期游客未被清理: user=${Boolean(staleAfter)}, progress=${Boolean(progressAfter)}`);
  }

  const recentAfter = await prisma.user.findUnique({ where: { id: recentGuest.id } });
  if (!recentAfter) {
    throw new Error('近期游客被误删');
  }

  const normalAfter = await prisma.user.findUnique({ where: { id: normalUser.id } });
  if (!normalAfter) {
    throw new Error('正式用户被误删');
  }

  await prisma.user.deleteMany({
    where: { id: { in: [recentGuest.id, normalUser.id] } }
  });

  console.log('✅ Guest cleanup 测试通过');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('❌ Guest cleanup 测试失败:', e);
  try {
    await prisma.$disconnect();
  } catch (_) {}
  process.exit(1);
});

