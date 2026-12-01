-- CreateTable
CREATE TABLE "ProjectSourceStatusEvent" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sourceRecordId" TEXT NOT NULL,
    "recordNumber" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fromStatusId" TEXT,
    "fromStatusCode" TEXT,
    "fromStatusLabel" TEXT,
    "statusId" TEXT NOT NULL,
    "statusCode" TEXT NOT NULL,
    "statusLabel" TEXT NOT NULL,
    "sourceChangedAt" TEXT,
    "previousObservedAt" TIMESTAMP(3),
    "observedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectSourceStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectSourceStatusEvent_projectId_sourceRecordId_observedA_key" ON "ProjectSourceStatusEvent"("projectId", "sourceRecordId", "observedAt");

-- AddForeignKey
ALTER TABLE "ProjectSourceStatusEvent" ADD CONSTRAINT "ProjectSourceStatusEvent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

