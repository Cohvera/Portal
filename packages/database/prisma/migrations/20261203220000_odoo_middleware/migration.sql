CREATE TABLE "OdooConnection" (
 "companyCode" TEXT PRIMARY KEY, "origin" TEXT NOT NULL, "database" TEXT NOT NULL, "odooCompanyId" INTEGER NOT NULL,
 "apiKey" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT false, "testedAt" TIMESTAMP(3),
 "nextSyncAt" TIMESTAMP(3), "leaseId" TEXT, "leaseUntil" TIMESTAMP(3), "lastSuccessAt" TIMESTAMP(3), "lastError" TEXT
);
CREATE TABLE "OdooProjectLink" (
 "companyCode" TEXT NOT NULL REFERENCES "OdooConnection"("companyCode") ON DELETE CASCADE ON UPDATE CASCADE,
 "projectId" TEXT NOT NULL, "remoteId" INTEGER, "baseline" JSONB, "issue" TEXT,
 PRIMARY KEY ("companyCode", "projectId")
);
CREATE UNIQUE INDEX "OdooProjectLink_companyCode_remoteId_key" ON "OdooProjectLink"("companyCode", "remoteId");
CREATE TABLE "OdooSyncRun" (
 "id" TEXT PRIMARY KEY, "companyCode" TEXT NOT NULL REFERENCES "OdooConnection"("companyCode") ON DELETE CASCADE ON UPDATE CASCADE,
 "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "finishedAt" TIMESTAMP(3), "preview" BOOLEAN NOT NULL,
 "processed" INTEGER NOT NULL DEFAULT 0, "conflicts" INTEGER NOT NULL DEFAULT 0, "error" TEXT, "details" JSONB
);
CREATE INDEX "OdooSyncRun_companyCode_startedAt_idx" ON "OdooSyncRun"("companyCode", "startedAt");
