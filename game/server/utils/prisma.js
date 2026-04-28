const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

let initPromise = null;

function shouldEnableSqlitePragmas() {
  const databaseUrl = String(process.env.DATABASE_URL || '').toLowerCase();
  return databaseUrl.startsWith('file:') || databaseUrl.includes('.db') || databaseUrl.includes('sqlite');
}

async function initPrisma() {
  await prisma.$connect();

  if (!shouldEnableSqlitePragmas()) {
    return;
  }

  // SQLite 并发写场景优化：WAL + 忙等待 + 外键约束。
  await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
  await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');

  await prisma.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS "IdempotencyRecord" ("id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "scope" TEXT NOT NULL, "key" TEXT NOT NULL, "response" JSONB NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "IdempotencyRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);'
  );
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "IdempotencyRecord_userId_scope_key_key" ON "IdempotencyRecord"("userId", "scope", "key");'
  );
  await prisma.$executeRawUnsafe(
    'CREATE INDEX IF NOT EXISTS "IdempotencyRecord_createdAt_idx" ON "IdempotencyRecord"("createdAt");'
  );
}

prisma.$ready = async () => {
  if (!initPromise) {
    initPromise = initPrisma();
  }
  return initPromise;
};

module.exports = prisma;
