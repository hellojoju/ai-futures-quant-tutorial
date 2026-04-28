-- Add activeKey to enforce single RUNNING Run per user (server authority).
ALTER TABLE "Run" ADD COLUMN "activeKey" TEXT;

CREATE UNIQUE INDEX "Run_activeKey_key" ON "Run"("activeKey");
CREATE INDEX "Run_userId_status_idx" ON "Run"("userId", "status");

