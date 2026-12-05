import { BadRequestException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { prisma } from "@cohvera/database";

export function changeHash(tool: string, args: Record<string, unknown>) {
  const { confirmed, confirmationId, ...payload } = args;
  const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)])) : value;
  return createHash("sha256").update(JSON.stringify(canonical({ tool, payload }))).digest("hex");
}
export async function previewChange(tokenId: string, tool: string, args: Record<string, unknown>) {
  const expiresAt = new Date(Date.now() + 10 * 60000);
  await prisma.mcpConfirmation.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const preview = await prisma.mcpConfirmation.create({ data: { tokenId, requestHash: changeHash(tool, args), expiresAt } });
  return { preview: true, tool, arguments: args, confirmationId: preview.id, expiresAt,
    message: "Nog niets gewijzigd. Toon deze aanvraag aan de gebruiker. Herhaal na goedkeuring dezelfde velden met confirmed=true en deze confirmationId." };
}
export async function consumeConfirmation(tokenId: string, tool: string, args: Record<string, unknown>) {
  if (typeof args.confirmationId !== "string") throw new BadRequestException("Vraag eerst een voorbeeld met confirmed=false.");
  const result = await prisma.mcpConfirmation.updateMany({ where: { id: args.confirmationId, tokenId,
    requestHash: changeHash(tool, args), expiresAt: { gt: new Date() }, consumedAt: null }, data: { consumedAt: new Date() } });
  if (result.count !== 1) throw new BadRequestException("Het voorbeeld is gewijzigd, verlopen of al gebruikt. Vraag een nieuw voorbeeld.");
}
