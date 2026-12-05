import { AsyncLocalStorage } from "node:async_hooks";
import { BadRequestException, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { prisma } from "@cohvera/database";
import type { Request } from "express";
import { actorInclude, type AuthContext } from "../auth/context";
import { authMode, entraSettings, publicOrigin } from "../auth/config";
import { hashToken } from "../auth/session";

export type McpAccess = { tokenId: string; allowWrite: boolean; context: AuthContext };
export const mcpAccess = new AsyncLocalStorage<McpAccess>();
export const isMcpPath = (path: string) => path.replace(/\/$/, "") === "/mcp";

export function tokenInput(value: unknown, allowed: string[]) {
  const b = value as Record<string, unknown> | null;
  if (!b || typeof b !== "object" || Array.isArray(b) ||
    typeof b.name !== "string" || !b.name.trim() || b.name.length > 80 ||
    !Array.isArray(b.companyCodes) || !b.companyCodes.length || b.companyCodes.length > 100 ||
    b.companyCodes.some(c => typeof c !== "string" || !allowed.includes(c)) ||
    (b.allowWrite !== undefined && typeof b.allowWrite !== "boolean") ||
    (b.days !== undefined && (!Number.isInteger(b.days) || Number(b.days) < 1 || Number(b.days) > 90)))
    throw new BadRequestException("Kies een naam, toegestane bedrijven en een geldigheid van 1 tot 90 dagen.");
  return { name: b.name.trim(), companyCodes: [...new Set(b.companyCodes as string[])],
    allowWrite: b.allowWrite === true, days: Number(b.days ?? 30) };
}

export function validateMcpRequest(req: Request) {
  if (req.headers.origin && req.headers.origin !== publicOrigin())
    throw new ForbiddenException("Niet-toegestane website.");
  if (["x-qbox-key", "x-warehouse-key", "x-teamleader-key"].some(h => req.headers[h] !== undefined))
    throw new UnauthorizedException("Gebruik alleen een persoonlijke MCP-sleutel.");
  if (req.headers.cookie?.split(";").some(c => c.trim().startsWith("cohvera_session=")))
    throw new UnauthorizedException("Combineer geen portalsessie met MCP-authenticatie.");
  const match = /^Bearer (coh_mcp_[A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? "");
  if (!match) throw new UnauthorizedException("Een persoonlijke MCP-sleutel is vereist.");
  return match[1];
}

export async function authenticateMcp(req: Request): Promise<McpAccess> {
  const raw = validateMcpRequest(req);
  const token = await prisma.mcpToken.findUnique({
    where: { tokenHash: hashToken(raw) }, include: { user: { include: actorInclude } },
  });
  const tenant = authMode() === "entra" ? entraSettings().tenant : null;
  if (!token || token.revokedAt || token.expiresAt <= new Date() || !token.user.isActive ||
    token.tenantId !== tenant || (tenant !== null && token.user.entraTenantId !== tenant))
    throw new UnauthorizedException("Ongeldige, ingetrokken of verlopen MCP-sleutel.");
  // Reload memberships on every request. Keys never confer platform administrator privileges.
  const actor = { ...token.user, memberships: token.user.memberships.filter(m =>
    m.company.isActive && token.companyCodes.includes(m.company.code)) };
  return { tokenId: token.id, allowWrite: token.allowWrite,
    context: { actor, roles: ["Portal.User"], mode: authMode() } };
}
