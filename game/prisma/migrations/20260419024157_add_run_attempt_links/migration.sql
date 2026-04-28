-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "runId" TEXT,
    "attemptId" TEXT,
    "code" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'MARKET',
    "price" REAL,
    "stopPrice" REAL,
    "takeProfitPrice" REAL,
    "quantity" INTEGER NOT NULL,
    "leverage" INTEGER NOT NULL DEFAULT 10,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "ContractAttempt" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("action", "code", "createdAt", "direction", "id", "leverage", "price", "quantity", "status", "stopPrice", "takeProfitPrice", "type", "updatedAt", "userId") SELECT "action", "code", "createdAt", "direction", "id", "leverage", "price", "quantity", "status", "stopPrice", "takeProfitPrice", "type", "updatedAt", "userId" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");
CREATE INDEX "Order_runId_createdAt_idx" ON "Order"("runId", "createdAt");
CREATE INDEX "Order_attemptId_createdAt_idx" ON "Order"("attemptId", "createdAt");
CREATE TABLE "new_Position" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "runId" TEXT,
    "attemptId" TEXT,
    "code" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "avgPrice" REAL NOT NULL,
    "leverage" INTEGER NOT NULL DEFAULT 10,
    "margin" REAL NOT NULL,
    "unrealizedPnl" REAL NOT NULL DEFAULT 0,
    "stopLossPrice" REAL,
    "takeProfitPrice" REAL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Position_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Position_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Position_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "ContractAttempt" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Position" ("avgPrice", "code", "createdAt", "direction", "id", "leverage", "margin", "quantity", "status", "stopLossPrice", "takeProfitPrice", "unrealizedPnl", "updatedAt", "userId") SELECT "avgPrice", "code", "createdAt", "direction", "id", "leverage", "margin", "quantity", "status", "stopLossPrice", "takeProfitPrice", "unrealizedPnl", "updatedAt", "userId" FROM "Position";
DROP TABLE "Position";
ALTER TABLE "new_Position" RENAME TO "Position";
CREATE INDEX "Position_userId_status_updatedAt_idx" ON "Position"("userId", "status", "updatedAt");
CREATE INDEX "Position_runId_status_updatedAt_idx" ON "Position"("runId", "status", "updatedAt");
CREATE INDEX "Position_attemptId_status_updatedAt_idx" ON "Position"("attemptId", "status", "updatedAt");
CREATE TABLE "new_TradeRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "runId" TEXT,
    "attemptId" TEXT,
    "orderId" TEXT,
    "code" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "quantity" INTEGER NOT NULL,
    "realizedPnl" REAL NOT NULL DEFAULT 0,
    "fee" REAL NOT NULL DEFAULT 0,
    "slippage" REAL NOT NULL DEFAULT 0,
    "fundingFee" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TradeRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TradeRecord_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TradeRecord_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "ContractAttempt" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_TradeRecord" ("action", "code", "createdAt", "direction", "fee", "fundingFee", "id", "orderId", "price", "quantity", "realizedPnl", "slippage", "userId") SELECT "action", "code", "createdAt", "direction", "fee", "fundingFee", "id", "orderId", "price", "quantity", "realizedPnl", "slippage", "userId" FROM "TradeRecord";
DROP TABLE "TradeRecord";
ALTER TABLE "new_TradeRecord" RENAME TO "TradeRecord";
CREATE INDEX "TradeRecord_userId_createdAt_idx" ON "TradeRecord"("userId", "createdAt");
CREATE INDEX "TradeRecord_runId_createdAt_idx" ON "TradeRecord"("runId", "createdAt");
CREATE INDEX "TradeRecord_attemptId_createdAt_idx" ON "TradeRecord"("attemptId", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
