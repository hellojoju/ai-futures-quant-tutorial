const cron = require('node-cron');
const prisma = require('../utils/prisma');

function getTtlDays() {
  const raw = process.env.GUEST_TTL_DAYS;
  const parsed = raw ? Number(raw) : 7;
  if (!Number.isFinite(parsed) || parsed <= 0) return 7;
  return parsed;
}

async function runCleanup({ ttlDays } = {}) {
  const useTtlDays = Number.isFinite(ttlDays) ? ttlDays : getTtlDays();
  const cutoff = new Date(Date.now() - useTtlDays * 24 * 60 * 60 * 1000);

  const candidates = await prisma.user.findMany({
    where: {
      password: '',
      username: { startsWith: 'guest_' },
      lastLoginAt: { lt: cutoff }
    },
    select: { id: true }
  });

  const ids = candidates.map((item) => item.id);
  if (ids.length === 0) return { ttlDays: useTtlDays, deleted: 0 };

  await prisma.$transaction([
    prisma.userProgress.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } })
  ]);

  return { ttlDays: useTtlDays, deleted: ids.length };
}

let started = false;

function start() {
  if (started) return;
  started = true;

  if (process.env.DISABLE_GUEST_CLEANUP === 'true') {
    console.log('⚠️ 游客清理任务已禁用 (DISABLE_GUEST_CLEANUP=true)');
    return;
  }

  const ttlDays = getTtlDays();
  cron.schedule('20 3 * * *', async () => {
    try {
      const result = await runCleanup({ ttlDays });
      if (result.deleted > 0) {
        console.log(`🧹 游客清理完成: deleted=${result.deleted}, ttlDays=${result.ttlDays}`);
      }
    } catch (error) {
      console.error('游客清理失败:', error?.message || error);
    }
  }, {
    timezone: 'Asia/Shanghai'
  });

  runCleanup({ ttlDays })
    .then((result) => {
      if (result.deleted > 0) {
        console.log(`🧹 游客清理完成: deleted=${result.deleted}, ttlDays=${result.ttlDays}`);
      }
    })
    .catch((error) => {
      console.error('游客清理失败:', error?.message || error);
    });
}

module.exports = { start, runCleanup };

