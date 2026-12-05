import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { prisma } from "@cohvera/database";
import { allowedCompanies, context, currentActor } from "../auth/context";
import { hashToken, opaqueToken } from "../auth/session";
import { tokenInput } from "./auth";

const publicFields = { id: true, name: true, companyCodes: true, allowWrite: true,
  createdAt: true, expiresAt: true, revokedAt: true } as const;

@Controller("auth/mcp-tokens")
export class McpTokensController {
  @Get() list() {
    return prisma.mcpToken.findMany({ where: { userId: currentActor().id },
      select: publicFields, orderBy: { createdAt: "desc" } });
  }
  @Post() async create(@Body() body: unknown) {
    const ctx = context(), input = tokenInput(body, allowedCompanies().map(c => c.code));
    const token = `coh_mcp_${opaqueToken()}`;
    const { days, ...data } = input;
    const row = await prisma.mcpToken.create({ data: { ...data, userId: ctx.actor.id,
      tenantId: ctx.mode === "entra" ? ctx.actor.entraTenantId : null,
      tokenHash: hashToken(token), expiresAt: new Date(Date.now() + days * 86400000) }, select: publicFields });
    return { ...row, token };
  }
  @Delete(":id") async revoke(@Param("id") id: string) {
    await prisma.mcpToken.updateMany({ where: { id, userId: currentActor().id, revokedAt: null },
      data: { revokedAt: new Date() } });
    return { revoked: true };
  }
}
