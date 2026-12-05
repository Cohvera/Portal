import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { prisma } from "@cohvera/database";
import { type Actor } from "../auth/context";
import { createPortalMcpServer, paginate } from "./server";
import { tokenInput, validateMcpRequest, type McpAccess } from "./auth";
import { changeHash } from "./confirmation";
import type { Request } from "express";

const actor = { id: "synthetic-user", isActive: true, memberships: [
  { companyId: "tomme", company: { code: "TOMME", name: "Tomme", isActive: true },
    role: { key: "viewer", permissions: ["projects.read", "tasks.read"].map(key => ({ permission: { key } })) } },
] } as unknown as Actor;
const access: McpAccess = { tokenId: "synthetic-token", allowWrite: false,
  context: { actor, roles: ["Portal.User"], mode: "development" } };
function value(result: Awaited<ReturnType<Client["callTool"]>>) {
  const content = result.content as { type: string; text: string }[];
  return JSON.parse(content[0].text);
}
async function connected(a = access) {
  const server = createPortalMcpServer(a), client = new Client({ name: "test", version: "1" });
  const [left, right] = InMemoryTransport.createLinkedPair();
  await server.connect(right); await client.connect(left);
  return { client, close: async () => { await client.close(); await server.close(); } };
}

test("MCP token input cannot widen company scope or use ambiguous flags", () => {
  const input = { name: " Assistant ", companyCodes: ["TOMME", "TOMME"] };
  assert.deepEqual(tokenInput(input, ["TOMME"]), { name: "Assistant", companyCodes: ["TOMME"], days: 30, allowWrite: false });
  for (const extra of [{ companyCodes: ["WARCO"] }, { companyCodes: [] }, { days: 91 }, { days: 1.5 }, { allowWrite: "true" }])
    assert.throws(() => tokenInput({ ...input, ...extra }, ["TOMME"]));
});

test("MCP accepts only dedicated bearer credentials and rejects browser sessions, bad origin and connector keys", () => {
  process.env.AUTH_MODE = "development"; process.env.WEB_URL = "http://localhost:3000";
  const bearer = `Bearer coh_mcp_${"a".repeat(43)}`;
  const req = (headers: Request["headers"]) => ({ headers } as Request);
  assert.equal(validateMcpRequest(req({ authorization: bearer })), bearer.slice(7));
  for (const headers of [{}, { authorization: "Bearer warehouse-key" }, { authorization: bearer, origin: "https://evil.example" },
    { authorization: bearer, cookie: "cohvera_session=abc" }, { authorization: bearer, "x-qbox-key": "another-key" }])
    assert.throws(() => validateMcpRequest(req(headers)));
});

test("MCP initialization, discovery, company isolation, validation and read-only capability", async () => {
  const { client, close } = await connected();
  try {
    const tools = (await client.listTools()).tools;
    assert.equal(tools.length, 13);
    for (const name of ["search_projects", "list_quotations", "get_sales_dashboard", "list_inspections", "get_strategy", "list_processes"])
      assert(tools.some(t => t.name === name));
    assert(tools.every(t => t.annotations?.readOnlyHint === true));
    assert.deepEqual(value(await client.callTool({ name: "list_companies" })), [{ code: "TOMME", name: "Tomme" }]);
    const forbidden = await client.callTool({ name: "search_projects", arguments: { companyCode: "WARCO" } });
    assert.equal(forbidden.isError, true);
    const denied = await client.callTool({ name: "list_inspections", arguments: { companyCode: "TOMME" } });
    assert.equal(denied.isError, true);
    const invalid = await client.callTool({ name: "search_projects", arguments: { companyCode: "../admin" } });
    assert.equal(invalid.isError, true);
    const hidden = await client.callTool({ name: "delete_task", arguments: { companyCode: "TOMME" } });
    assert.equal(hidden.isError, true);
  } finally { await close(); }
});

test("MCP writes enforce company permissions, preview, bound confirmation, one-time consumption and audit", async t => {
  const admin = structuredClone(actor);
  admin.memberships[0].role.key = "company-admin";
  const confirmations = new Map<string, { tokenId: string; requestHash: string; expiresAt: Date; consumed: boolean }>();
  let created = 0, audits = 0;
  function stub<T extends object, K extends keyof T>(target: T, key: K, replacement: unknown) {
    const original = target[key]; target[key] = replacement as T[K]; t.after(() => { target[key] = original; });
  }
  stub(prisma.mcpConfirmation, "deleteMany", async () => ({ count: 0 }));
  stub(prisma.mcpConfirmation, "create", async ({ data }: { data: { tokenId: string; requestHash: string; expiresAt: Date } }) => {
    const id = `preview-${confirmations.size}`; confirmations.set(id, { ...data, consumed: false }); return { id };
  });
  stub(prisma.mcpConfirmation, "updateMany", async ({ where }: { where: { id: string; tokenId: string; requestHash: string } }) => {
    const row = confirmations.get(where.id);
    if (!row || row.consumed || row.requestHash !== where.requestHash || row.tokenId !== where.tokenId) return { count: 0 };
    row.consumed = true; return { count: 1 };
  });
  stub(prisma.auditLog, "create", async () => { audits++; return {}; });
  stub(prisma.project, "findFirst", async () => ({ id: "p" }));
  stub(prisma.projectTask, "create", async () => { created++; return { id: "new-task" }; });
  const writable = { ...access, allowWrite: true, context: { ...access.context, actor: admin } };
  const { client, close } = await connected(writable);
  try {
    const args = { companyCode: "TOMME", projectId: "p", data: { title: "Follow up" } };
    assert((await client.listTools()).tools.some(tool => tool.name === "create_task"));
    const noPreview = await client.callTool({ name: "create_task", arguments: { ...args, confirmed: true } });
    assert.equal(noPreview.isError, true); assert.equal(created, 0);
    const preview = value(await client.callTool({ name: "create_task", arguments: args }));
    assert.equal(preview.preview, true); assert.equal(created, 0); assert.equal(audits, 0);
    const changed = await client.callTool({ name: "create_task", arguments: { ...args, data: { title: "Different" }, confirmed: true, confirmationId: preview.confirmationId } });
    assert.equal(changed.isError, true); assert.equal(created, 0);
    const result = await client.callTool({ name: "create_task", arguments: { ...args, confirmed: true, confirmationId: preview.confirmationId } });
    assert(!result.isError); assert.equal(created, 1); assert.equal(audits, 1);
    const replay = await client.callTool({ name: "create_task", arguments: { ...args, confirmed: true, confirmationId: preview.confirmationId } });
    assert.equal(replay.isError, true); assert.equal(created, 1);
    const otherCompany = await client.callTool({ name: "create_task", arguments: { ...args, companyCode: "WARCO" } });
    assert.equal(otherCompany.isError, true);
  } finally { await close(); }
  const viewer = await connected({ ...access, allowWrite: true });
  try { assert.equal((await viewer.client.callTool({ name: "create_task", arguments: { companyCode: "TOMME", projectId: "p", data: { title: "No rights" } } })).isError, true); }
  finally { await viewer.close(); }
});

test("confirmation binding excludes only approval flags; pagination is explicit", () => {
  const payload = { companyCode: "TOMME", data: { title: "task" } };
  assert.equal(changeHash("create_task", payload), changeHash("create_task", { ...payload, confirmed: true, confirmationId: "id" }));
  assert.equal(changeHash("create_task", payload), changeHash("create_task", { data: { title: "task" }, companyCode: "TOMME" }));
  assert.notEqual(changeHash("create_task", payload), changeHash("delete_task", payload));
  assert.deepEqual(paginate([1, 2, 3], 0, 2), { items: [1, 2], total: 3, nextOffset: 2 });
  assert.deepEqual(paginate([1, 2, 3], 2, 2), { items: [3], total: 3, nextOffset: null });
});
