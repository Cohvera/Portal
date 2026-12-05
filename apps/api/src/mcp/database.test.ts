import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Request } from "express";
import { prisma } from "@cohvera/database";
import { authenticateMcp } from "./auth";
import { hashToken, opaqueToken } from "../auth/session";
import { previewChange, consumeConfirmation } from "./confirmation";

test("PostgreSQL: MCP hashes, expiry/revocation, company scope and atomic single-use confirmations", {
  skip: process.env.MCP_DATABASE_TESTS !== "1",
}, async () => {
  process.env.AUTH_MODE = "development";
  const user = await prisma.user.create({ data: { email: `mcp-${randomUUID()}@example.invalid`, displayName: "MCP test" } });
  try {
    const raw = `coh_mcp_${opaqueToken()}`;
    const token = await prisma.mcpToken.create({ data: { tokenHash: hashToken(raw), userId: user.id,
      name: "CI test", companyCodes: ["TOMME"], expiresAt: new Date(Date.now() + 60000) } });
    const req = { headers: { authorization: `Bearer ${raw}` } } as Request;
    const access = await authenticateMcp(req);
    assert.equal(access.tokenId, token.id);
    assert.equal(access.context.actor!.memberships.length, 0); // A key cannot grant absent membership.
    assert.equal(access.allowWrite, false);
    const args = { companyCode: "TOMME", data: { title: "test" } };
    const preview = await previewChange(token.id, "create_task", args);
    const accepted = await Promise.allSettled([
      consumeConfirmation(token.id, "create_task", { ...args, confirmationId: preview.confirmationId }),
      consumeConfirmation(token.id, "create_task", { ...args, confirmationId: preview.confirmationId }),
    ]);
    assert.equal(accepted.filter(r => r.status === "fulfilled").length, 1);
    const expiring = await previewChange(token.id, "create_task", args);
    await prisma.mcpConfirmation.update({ where: { id: expiring.confirmationId }, data: { expiresAt: new Date(Date.now() - 1) } });
    await assert.rejects(() => consumeConfirmation(token.id, "create_task", { ...args, confirmationId: expiring.confirmationId }));
    await prisma.mcpToken.update({ where: { id: token.id }, data: { revokedAt: new Date() } });
    await assert.rejects(() => authenticateMcp(req));
    await prisma.mcpToken.update({ where: { id: token.id }, data: { revokedAt: null, expiresAt: new Date(Date.now() - 1) } });
    await assert.rejects(() => authenticateMcp(req));
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    assert.equal(await prisma.mcpToken.count({ where: { userId: user.id } }), 0);
    await prisma.$disconnect();
  }
});
