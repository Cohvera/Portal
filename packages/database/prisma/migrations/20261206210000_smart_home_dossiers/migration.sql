
CREATE TABLE "SmartHomeDossier" (
 "projectId" TEXT PRIMARY KEY,
 "data" JSONB NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "updatedBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SmartHomeDossier_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "ToolCatalog" ("id","kind","name","description","href","companyCodes","updatedAt")
VALUES ('smart-home','builtin','','','',ARRAY['QHOME'],CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
