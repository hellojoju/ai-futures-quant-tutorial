-- CreateTable
CREATE TABLE "Run" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "seed" TEXT,
    "difficulty" TEXT NOT NULL DEFAULT 'rookie',
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "score" REAL NOT NULL DEFAULT 0,
    "grade" TEXT,
    "summary" JSONB,
    "metadata" JSONB,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "Run_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContractAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "templateVersion" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "params" JSONB,
    "passed" BOOLEAN,
    "score" REAL NOT NULL DEFAULT 0,
    "grade" TEXT,
    "scoreBreakdown" JSONB,
    "runtimeSummary" JSONB,
    "linkedEntities" JSONB,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "ContractAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ContractAttempt_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RunCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "cardType" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "source" TEXT,
    "consumed" BOOLEAN NOT NULL DEFAULT false,
    "consumedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RunCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RunCard_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Run_userId_startedAt_idx" ON "Run"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "ContractAttempt_userId_startedAt_idx" ON "ContractAttempt"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "ContractAttempt_runId_startedAt_idx" ON "ContractAttempt"("runId", "startedAt");

-- CreateIndex
CREATE INDEX "RunCard_runId_cardType_idx" ON "RunCard"("runId", "cardType");

-- CreateIndex
CREATE INDEX "RunCard_userId_createdAt_idx" ON "RunCard"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RunCard_runId_cardId_key" ON "RunCard"("runId", "cardId");
