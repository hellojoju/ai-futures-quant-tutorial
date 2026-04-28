-- Multi-user prep schema alignment
-- Goal: make migration history converge to current runtime schema.

-- 1) Kline unique key: timestamp -> (code, timestamp)
DROP INDEX IF EXISTS "Kline_timestamp_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Kline_code_timestamp_key" ON "Kline"("code", "timestamp");

-- 2) User table reshape:
--    virtualMoney -> money, and add JSON state columns.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "position" TEXT NOT NULL DEFAULT 'apprentice',
    "level" INTEGER NOT NULL DEFAULT 1,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "money" REAL NOT NULL DEFAULT 10000,
    "skillPoints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pitfallHistory" JSONB,
    "trustScores" JSONB,
    "reputation" JSONB,
    "psychologicalState" JSONB
);

INSERT INTO "new_User" (
    "id",
    "username",
    "password",
    "nickname",
    "position",
    "level",
    "experience",
    "money",
    "skillPoints",
    "createdAt",
    "lastLoginAt",
    "pitfallHistory",
    "trustScores",
    "reputation",
    "psychologicalState"
)
SELECT
    "id",
    "username",
    "password",
    "nickname",
    "position",
    "level",
    "experience",
    "virtualMoney",
    "skillPoints",
    "createdAt",
    "lastLoginAt",
    NULL,
    NULL,
    NULL,
    NULL
FROM "User";

DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- 3) New trading split tables
CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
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
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Position" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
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
    CONSTRAINT "Position_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "TradeRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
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
    CONSTRAINT "TradeRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4) Intel / idempotency tables
CREATE TABLE IF NOT EXISTS "IdempotencyRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IdempotencyRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "News" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "source" TEXT NOT NULL DEFAULT 'System',
    "level" TEXT NOT NULL DEFAULT 'info',
    "tier" TEXT NOT NULL DEFAULT 'T2',
    "variety" TEXT,
    "timestamp" DATETIME NOT NULL,
    "releaseAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "UserIntel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "newsId" TEXT NOT NULL,
    "boughtAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserIntel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserIntel_newsId_fkey" FOREIGN KEY ("newsId") REFERENCES "News" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 5) Trade -> TradeRecord backfill (legacy table from old schema)
CREATE TABLE IF NOT EXISTS "Trade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "price" REAL NOT NULL,
    "pnl" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'closed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME
);

INSERT OR IGNORE INTO "TradeRecord" (
    "id",
    "userId",
    "orderId",
    "code",
    "direction",
    "action",
    "price",
    "quantity",
    "realizedPnl",
    "fee",
    "slippage",
    "fundingFee",
    "createdAt"
)
SELECT
    "id",
    "userId",
    NULL,
    "code",
    "direction",
    CASE
      WHEN LOWER(COALESCE("status", '')) = 'open' THEN 'OPEN'
      ELSE 'CLOSE'
    END,
    "price",
    CAST(
      CASE
        WHEN "quantity" < 1 THEN 1
        ELSE ROUND("quantity")
      END
      AS INTEGER
    ),
    "pnl",
    0,
    0,
    0,
    COALESCE("closedAt", "createdAt")
FROM "Trade";

DROP TABLE IF EXISTS "Trade";

-- 6) Indexes
CREATE INDEX IF NOT EXISTS "IdempotencyRecord_createdAt_idx" ON "IdempotencyRecord"("createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "IdempotencyRecord_userId_scope_key_key" ON "IdempotencyRecord"("userId", "scope", "key");
CREATE UNIQUE INDEX IF NOT EXISTS "UserIntel_userId_newsId_key" ON "UserIntel"("userId", "newsId");
CREATE INDEX IF NOT EXISTS "News_timestamp_idx" ON "News"("timestamp");
CREATE INDEX IF NOT EXISTS "News_releaseAt_idx" ON "News"("releaseAt");
