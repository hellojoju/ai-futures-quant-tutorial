const prisma = require('../utils/prisma');

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function evaluatePositionsForCode(code, price, options = {}) {
  const maintenanceRate = Number.isFinite(options.maintenanceRate) ? options.maintenanceRate : 0.5;

  if (!code || !Number.isFinite(price) || price <= 0) {
    return { checked: 0, liquidated: 0 };
  }

  return prisma.$transaction(async (tx) => {
    let liquidated = 0;
    let executedOrders = 0;

    // 1. 处理限价单/止损单撮合
    const pendingOrders = await tx.order.findMany({
      where: { code, status: 'PENDING' }
    });

    for (const order of pendingOrders) {
      let shouldExecute = false;
      
      if (order.type === 'LIMIT') {
        if (order.direction === 'LONG' && price <= order.price) shouldExecute = true;
        if (order.direction === 'SHORT' && price >= order.price) shouldExecute = true;
      } else if (order.type === 'STOP') {
        if (order.direction === 'LONG' && price >= order.price) shouldExecute = true;
        if (order.direction === 'SHORT' && price <= order.price) shouldExecute = true;
      }

      if (shouldExecute) {
        executedOrders += 1;
        // 执行挂单逻辑
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'FILLED' }
        });

        const actualPrice = price; // 假设触价即成交，这里可以加滑点

        if (order.action === 'OPEN') {
          // 开仓
          const existing = await tx.position.findFirst({
            where: {
              userId: order.userId,
              code,
              direction: order.direction,
              status: 'OPEN',
              ...(order.attemptId ? { attemptId: order.attemptId } : {})
            }
          });
          
          const requiredMargin = (order.price * order.quantity) / order.leverage;
          const stopLossPrice = order.stopPrice != null ? clampNumber(order.stopPrice, 0, 999999999, null) : null;
          const takeProfitPrice = order.takeProfitPrice != null ? clampNumber(order.takeProfitPrice, 0, 999999999, null) : null;

          if (existing) {
            await tx.position.update({
              where: { id: existing.id },
              data: {
                quantity: existing.quantity + order.quantity,
                avgPrice: ((existing.avgPrice * existing.quantity) + (actualPrice * order.quantity)) / (existing.quantity + order.quantity),
                margin: existing.margin + requiredMargin,
                stopLossPrice: stopLossPrice != null ? stopLossPrice : existing.stopLossPrice,
                takeProfitPrice: takeProfitPrice != null ? takeProfitPrice : existing.takeProfitPrice
              }
            });
          } else {
            await tx.position.create({
              data: {
                runId: order.runId || null,
                attemptId: order.attemptId || null,
                userId: order.userId, code, direction: order.direction, quantity: order.quantity,
                avgPrice: actualPrice, leverage: order.leverage, margin: requiredMargin,
                unrealizedPnl: 0,
                stopLossPrice,
                takeProfitPrice,
                status: 'OPEN'
              }
            });
          }

          await tx.tradeRecord.create({
            data: {
              runId: order.runId || null,
              attemptId: order.attemptId || null,
              userId: order.userId, orderId: order.id, code, direction: order.direction, action: 'OPEN',
              price: actualPrice, quantity: order.quantity, realizedPnl: 0, fee: 0
            }
          });
        } else if (order.action === 'CLOSE') {
          // 平仓
          const position = await tx.position.findFirst({
            where: {
              userId: order.userId,
              code,
              direction: order.direction,
              status: 'OPEN',
              ...(order.attemptId ? { attemptId: order.attemptId } : {})
            }
          });

          if (position && position.quantity >= order.quantity) {
            const releasedMargin = (position.margin * order.quantity) / position.quantity;
            const realizedPnl = order.direction === 'LONG'
              ? (actualPrice - position.avgPrice) * order.quantity
              : (position.avgPrice - actualPrice) * order.quantity;

            const newQuantity = position.quantity - order.quantity;
            await tx.position.update({
              where: { id: position.id },
              data: {
                quantity: newQuantity,
                margin: position.margin - releasedMargin,
                unrealizedPnl: newQuantity === 0 ? 0 : position.unrealizedPnl,
                status: newQuantity === 0 ? 'CLOSED' : 'OPEN'
              }
            });

            const user = await tx.user.findUnique({ where: { id: order.userId } });
            await tx.user.update({
              where: { id: order.userId },
              data: { money: (user.money || 0) + releasedMargin + realizedPnl }
            });

            await tx.tradeRecord.create({
              data: {
                runId: order.runId || null,
                attemptId: order.attemptId || null,
                userId: order.userId, orderId: order.id, code, direction: order.direction, action: 'CLOSE',
                price: actualPrice, quantity: order.quantity, realizedPnl, fee: 0
              }
            });
          } else {
            // 持仓不足，撤单
            await tx.order.update({
              where: { id: order.id },
              data: { status: 'CANCELED' }
            });
          }
        }
      }
    }

    // 重新获取持仓计算爆仓（因为刚才可能撮合了新持仓）
    const positions = await tx.position.findMany({
      where: { code, status: 'OPEN' }
    });

    for (const pos of positions) {
      const pnl = pos.direction === 'LONG'
        ? (price - pos.avgPrice) * pos.quantity
        : (pos.avgPrice - price) * pos.quantity;

      const equity = (pos.margin || 0) + pnl;
      const maintenance = (pos.margin || 0) * maintenanceRate;

      const stopLoss = pos.stopLossPrice != null ? clampNumber(pos.stopLossPrice, 0, 999999999, null) : null;
      const takeProfit = pos.takeProfitPrice != null ? clampNumber(pos.takeProfitPrice, 0, 999999999, null) : null;

      const stopLossTriggered = stopLoss != null && (pos.direction === 'LONG' ? price <= stopLoss : price >= stopLoss);
      const takeProfitTriggered = takeProfit != null && (pos.direction === 'LONG' ? price >= takeProfit : price <= takeProfit);

      if (stopLossTriggered || takeProfitTriggered) {
        const user = await tx.user.findUnique({ where: { id: pos.userId } });
        const released = Number(pos.margin || 0);
        const realizedPnl = pnl;
        const newMoney = Number(user.money || 0) + released + realizedPnl;

        await tx.user.update({
          where: { id: pos.userId },
          data: { money: Math.max(0, newMoney) }
        });

        await tx.tradeRecord.create({
          data: {
            userId: pos.userId,
            runId: pos.runId || null,
            attemptId: pos.attemptId || null,
            orderId: null,
            code,
            direction: pos.direction,
            action: stopLossTriggered ? 'STOP_LOSS' : 'TAKE_PROFIT',
            price,
            quantity: pos.quantity,
            realizedPnl,
            fee: 0
          }
        });

        await tx.position.update({
          where: { id: pos.id },
          data: {
            quantity: 0,
            margin: 0,
            unrealizedPnl: 0,
            status: 'CLOSED'
          }
        });

        continue;
      }

      if (equity <= maintenance) {
        liquidated += 1;

        const user = await tx.user.findUnique({ where: { id: pos.userId } });
        const newMoney = Math.max(0, Number(user.money || 0) + equity);

        await tx.user.update({
          where: { id: pos.userId },
          data: { money: newMoney }
        });

        await tx.tradeRecord.create({
          data: {
            userId: pos.userId,
            runId: pos.runId || null,
            attemptId: pos.attemptId || null,
            orderId: null,
            code,
            direction: pos.direction,
            action: 'LIQUIDATE',
            price,
            quantity: pos.quantity,
            realizedPnl: pnl,
            fee: 0
          }
        });

        await tx.position.update({
          where: { id: pos.id },
          data: {
            quantity: 0,
            margin: 0,
            unrealizedPnl: 0,
            status: 'LIQUIDATED'
          }
        });
      } else {
        await tx.position.update({
          where: { id: pos.id },
          data: { unrealizedPnl: pnl }
        });
      }
    }

    return { checked: positions.length, liquidated };
  });
}

module.exports = {
  evaluatePositionsForCode
};
