ALTER TABLE "OdooConnection" ADD COLUMN "companyId" TEXT;
UPDATE "OdooConnection" oc SET "companyId" = c.id FROM "Company" c WHERE c.code = oc."companyCode";
ALTER TABLE "OdooConnection" ALTER COLUMN "companyId" SET NOT NULL;
CREATE UNIQUE INDEX "OdooConnection_companyId_key" ON "OdooConnection"("companyId");
CREATE UNIQUE INDEX "OdooConnection_origin_database_odooCompanyId_key" ON "OdooConnection"("origin", "database", "odooCompanyId");
CREATE UNIQUE INDEX "OdooConnection_companyCode_companyId_key" ON "OdooConnection"("companyCode", "companyId");
CREATE UNIQUE INDEX "Company_code_id_key" ON "Company"(code, id);
ALTER TABLE "OdooConnection" ADD CONSTRAINT "OdooConnection_companyCode_companyId_fkey" FOREIGN KEY ("companyCode", "companyId") REFERENCES "Company"(code, id) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OdooProjectLink" ADD COLUMN "companyId" TEXT;
UPDATE "OdooProjectLink" l SET "companyId" = c."companyId" FROM "OdooConnection" c WHERE c."companyCode" = l."companyCode";
ALTER TABLE "OdooProjectLink" ALTER COLUMN "companyId" SET NOT NULL;
CREATE UNIQUE INDEX "OdooProjectLink_projectId_key" ON "OdooProjectLink"("projectId");
CREATE UNIQUE INDEX "OdooProjectLink_projectId_companyId_key" ON "OdooProjectLink"("projectId", "companyId");
CREATE UNIQUE INDEX "Project_id_companyId_key" ON "Project"(id, "companyId");
ALTER TABLE "OdooProjectLink" DROP CONSTRAINT "OdooProjectLink_companyCode_fkey";
ALTER TABLE "OdooProjectLink" ADD CONSTRAINT "OdooProjectLink_companyCode_companyId_fkey" FOREIGN KEY ("companyCode", "companyId") REFERENCES "OdooConnection"("companyCode", "companyId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OdooProjectLink" ADD CONSTRAINT "OdooProjectLink_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "Project"(id, "companyId") ON DELETE CASCADE ON UPDATE CASCADE;
