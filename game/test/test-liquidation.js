const { PrismaClient } = require('@prisma/client');
const { evaluatePositionsForCode } = require('../server/services/risk-engine');

const prisma = new PrismaClient();

async function run() {
  console.log('🧪 开始测试爆仓风控引擎...');

  const user = await prisma.user.create({
    data: {
      username: `test_liq_${Date.now()}`,
      password: 'password123',
      nickname: 'LiqTester',
      money: 9000
    }
  });

  const position = await prisma.position.create({
    data: {
      userId: user.id,
      code: 'LQ0',
      direction: 'LONG',
      quantity: 10,
      avgPrice: 3500,
      leverage: 10,
      margin: 1000,
      unrealizedPnl: 0,
      status: 'OPEN'
    }
  });

  try {
    const result = await evaluatePositionsForCode('LQ0', 3000, { maintenanceRate: 0.5 });
    if (result.liquidated !== 1) {
      console.error('❌ 爆仓数量不正确:', result);
      process.exit(1);
    }

    const updatedPos = await prisma.position.findUnique({ where: { id: position.id } });
    if (!updatedPos || updatedPos.status !== 'LIQUIDATED' || updatedPos.quantity !== 0) {
      console.error('❌ 持仓未被正确爆仓:', updatedPos);
      process.exit(1);
    }

    const updatedUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!updatedUser || updatedUser.money !== 5000) {
      console.error('❌ 用户资金结算不正确:', updatedUser);
      process.exit(1);
    }

    const records = await prisma.tradeRecord.findMany({
      where: { userId: user.id, action: 'LIQUIDATE' }
    });
    if (records.length !== 1 || records[0].realizedPnl !== -5000) {
      console.error('❌ 爆仓流水不正确:', records);
      process.exit(1);
    }

    console.log('🎉 爆仓风控引擎测试通过');
  } catch (e) {
    console.error('❌ 测试出错:', e);
    process.exit(1);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

run();
