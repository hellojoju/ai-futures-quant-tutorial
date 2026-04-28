const prisma = require('../server/utils/prisma');

async function main() {
  const ts = new Date(2020, 0, 1, 0, 0, 0);

  await prisma.kline.deleteMany({
    where: { timestamp: ts }
  });

  await prisma.kline.create({
    data: {
      code: 'RB0',
      open: 1,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
      timestamp: ts
    }
  });

  await prisma.kline.create({
    data: {
      code: 'I0',
      open: 10,
      high: 10,
      low: 10,
      close: 10,
      volume: 10,
      timestamp: ts
    }
  });

  const count = await prisma.kline.count({
    where: { timestamp: ts }
  });

  if (count !== 2) {
    throw new Error(`expected 2 klines at same timestamp, got ${count}`);
  }

  await prisma.kline.upsert({
    where: {
      code_timestamp: {
        code: 'RB0',
        timestamp: ts
      }
    },
    create: {
      code: 'RB0',
      open: 1,
      high: 1,
      low: 1,
      close: 2,
      volume: 1,
      timestamp: ts
    },
    update: {
      close: 2
    }
  });

  const rb = await prisma.kline.findUnique({
    where: {
      code_timestamp: {
        code: 'RB0',
        timestamp: ts
      }
    }
  });

  if (!rb || rb.close !== 2) {
    throw new Error(`expected RB0.close=2, got ${rb ? rb.close : 'null'}`);
  }

  console.log('PASS test-kline-uniqueness');
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e.message);
    await prisma.$disconnect();
    process.exit(1);
  });

