const prisma = require('../server/utils/prisma');

const DEFAULT_CODES = ['RB0', 'HC0', 'I0', 'J0', 'JM0', 'CU0', 'AL0', 'ZN0', 'AU0', 'AG0'];

function parseCodes() {
  const raw = String(process.env.SEED_CODES || '').trim();
  if (!raw) return DEFAULT_CODES;
  return raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

async function main() {
  if (typeof prisma.$ready === 'function') {
    await prisma.$ready();
  }

  const now = new Date();
  const minuteKey = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const codes = parseCodes();

  for (const code of codes) {
    const base = code === 'RB0' ? 3500 : 1000;
    const bars = 30;

    for (let i = bars - 1; i >= 0; i -= 1) {
      const ts = new Date(minuteKey.getTime() - i * 60 * 1000);
      const idx = bars - 1 - i;

      const drift = code === 'RB0' ? 0.3 : code === 'HC0' ? -0.3 : 0.0;
      const close = base + drift * idx;

      const rangePct = code === 'I0' ? 0.02 : 0.002;
      const high = close * (1 + rangePct);
      const low = close * (1 - rangePct);

      await prisma.kline.upsert({
        where: {
          code_timestamp: {
            code,
            timestamp: ts
          }
        },
        create: {
          code,
          open: close,
          high,
          low,
          close,
          volume: 1000,
          timestamp: ts
        },
        update: {
          open: close,
          high,
          low,
          close,
          volume: 1000
        }
      });
    }
  }

  console.log('[Seed Kline] PASS');
  console.log(JSON.stringify({ codes, timestamp: minuteKey.toISOString() }, null, 2));
}

main()
  .catch((error) => {
    console.error('[Seed Kline] FAIL:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (_e) {}
  });
