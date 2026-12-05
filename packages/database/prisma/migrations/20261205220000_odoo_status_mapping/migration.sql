ALTER TABLE "OdooConnection" ADD COLUMN "statusMappingMode" TEXT NOT NULL DEFAULT 'automatic';
ALTER TABLE "OdooConnection" ADD COLUMN "statusMappingRevision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "OdooConnection" ADD CONSTRAINT "OdooConnection_statusMappingMode_check" CHECK ("statusMappingMode" IN ('automatic', 'manual'));
CREATE TABLE "OdooStatusMapping" (
 "companyCode" TEXT NOT NULL REFERENCES "OdooConnection"("companyCode") ON DELETE CASCADE ON UPDATE CASCADE,
 "source" TEXT NOT NULL CHECK ("source" IN ('PLENION','TEAMLEADER')),
 "sourceStatusKey" TEXT NOT NULL, "sourceStatusLabel" TEXT NOT NULL,
 "odooStageId" INTEGER NOT NULL CHECK ("odooStageId" > 0), "odooStageName" TEXT NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("companyCode", "source", "sourceStatusKey")
);
