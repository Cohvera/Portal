CREATE TABLE "McpToken" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tenantId" TEXT,
  "companyCodes" TEXT[] NOT NULL,
  "allowWrite" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "McpToken_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "McpToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "McpToken_tokenHash_key" ON "McpToken"("tokenHash");
CREATE INDEX "McpToken_userId_createdAt_idx" ON "McpToken"("userId", "createdAt");
CREATE TABLE "McpConfirmation" (
  "id" TEXT NOT NULL,
  "tokenId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  CONSTRAINT "McpConfirmation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "McpConfirmation_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "McpToken"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "McpConfirmation_expiresAt_idx" ON "McpConfirmation"("expiresAt");
