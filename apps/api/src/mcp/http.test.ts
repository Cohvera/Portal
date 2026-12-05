import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { prisma } from "@cohvera/database";
import { configuredApp } from "../main";
import { hashToken } from "../auth/session";
import type { Actor } from "../auth/context";

test("HTTP MCP authenticates every request, isolates credentials, and revokes immediately", async t => {
  process.env.AUTH_MODE = "development"; process.env.WEB_URL = "http://localhost:3000";
  const raw = `coh_mcp_${"a".repeat(43)}`;
  const actor = { id: "synthetic-user", isActive: true, memberships: [
    { companyId: "tomme", company: { code: "TOMME", name: "Tomme", isActive: true },
      role: { key: "viewer", permissions: [{ permission: { key: "projects.read" } }] } },
  ] } as unknown as Actor;
  const token = { id: "token-id", user: actor, tenantId: null, allowWrite: false,
    companyCodes: ["TOMME"], expiresAt: new Date(Date.now() + 60000), revokedAt: null as Date | null };
  const original = prisma.mcpToken.findUnique;
  prisma.mcpToken.findUnique = (async ({ where }: { where: { tokenHash: string } }) =>
    where.tokenHash === hashToken(raw) ? token : null) as unknown as typeof original;
  t.after(() => { prisma.mcpToken.findUnique = original; });
  const app = await configuredApp(); app.useLogger(false);
  const client = new Client({ name: "http-test", version: "1" });
  try {
    await app.listen(0, "127.0.0.1");
    const root = await app.getUrl();
    const headers = { Authorization: `Bearer ${raw}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
    assert.equal((await fetch(root + "/mcp")).status, 401);
    assert.equal((await fetch(root + "/mcp", { headers: { cookie: "cohvera_session=browser" } })).status, 401);
    assert.equal((await fetch(root + "/mcp", { headers })).status, 405);
    assert.equal((await fetch(root + "/mcp", { method: "POST", headers: { ...headers, Origin: "https://evil.example" }, body: "{}" })).status, 403);
    await client.connect(new StreamableHTTPClientTransport(new URL(root + "/mcp"), { requestInit: { headers: { Authorization: `Bearer ${raw}` } } }));
    assert.equal((await client.listTools()).tools.length, 13);
    const companies = await client.callTool({ name: "list_companies" });
    assert.deepEqual(JSON.parse((companies.content as { text: string }[])[0].text), [{ code: "TOMME", name: "Tomme" }]);
    token.user.isActive = false;
    assert.equal((await fetch(root + "/mcp", { headers })).status, 401);
    token.user.isActive = true;
    token.expiresAt = new Date(Date.now() - 1);
    assert.equal((await fetch(root + "/mcp", { headers })).status, 401);
    token.expiresAt = new Date(Date.now() + 60000);
    token.revokedAt = new Date();
    assert.equal((await fetch(root + "/mcp", { headers })).status, 401);
    await assert.rejects(() => client.listTools());
  } finally { await client.close(); await app.close(); }
});
