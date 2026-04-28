const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testTradingModels() {
  console.log('🧪 开始测试交易相关的数据模型...');

  try {
    // 1. 创建测试用户
    const testUser = await prisma.user.create({
      data: {
        username: `test_trader_${Date.now()}`,
        password: 'password123',
        nickname: 'TraderTest',
        money: 100000 // 10万启动资金
      }
    });
    console.log(`✅ 创建测试用户成功: ${testUser.username}`);

    // 2. 创建 Order (买入开多单委托)
    const order = await prisma.order.create({
      data: {
        userId: testUser.id,
        code: 'RB0',
        direction: 'LONG',
        action: 'OPEN',
        type: 'MARKET',
        quantity: 10,
        leverage: 10,
        status: 'FILLED'
      }
    });
    console.log(`✅ 创建 Order 成功: ${order.id} | Action: ${order.action}`);

    // 3. 创建 Position (持仓)
    const position = await prisma.position.create({
      data: {
        userId: testUser.id,
        code: 'RB0',
        direction: 'LONG',
        quantity: 10,
        avgPrice: 3500.0,
        leverage: 10,
        margin: 3500.0, // (3500 * 10) / 10
        unrealizedPnl: 0,
        status: 'OPEN'
      }
    });
    console.log(`✅ 创建 Position 成功: ${position.id} | Qty: ${position.quantity} | AvgPrice: ${position.avgPrice}`);

    // 4. 创建 TradeRecord (成交记录)
    const record = await prisma.tradeRecord.create({
      data: {
        userId: testUser.id,
        orderId: order.id,
        code: 'RB0',
        direction: 'LONG',
        action: 'OPEN',
        price: 3500.0,
        quantity: 10,
        fee: 5.0
      }
    });
    console.log(`✅ 创建 TradeRecord 成功: ${record.id} | Price: ${record.price}`);

    // 5. 查询用户关联数据
    const userWithTrades = await prisma.user.findUnique({
      where: { id: testUser.id },
      include: {
        orders: true,
        positions: true,
        tradeRecords: true
      }
    });

    if (userWithTrades.orders.length === 1 && 
        userWithTrades.positions.length === 1 && 
        userWithTrades.tradeRecords.length === 1) {
      console.log('✅ 数据关联查询成功，所有记录均能通过用户查询到。');
    } else {
      console.error('❌ 数据关联查询失败');
    }

    // 6. 清理测试数据
    await prisma.user.delete({ where: { id: testUser.id } });
    console.log('✅ 测试数据清理成功');

    console.log('🎉 所有交易模型测试通过！');
  } catch (e) {
    console.error('❌ 测试出错:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testTradingModels();
