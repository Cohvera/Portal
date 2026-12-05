import { All, Controller, Req, Res, UnauthorizedException } from "@nestjs/common";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";
import { mcpAccess } from "./auth";
import { createPortalMcpServer } from "./server";

@Controller("mcp")
export class McpController {
  @All() async handle(@Req() req: Request, @Res() res: Response) {
    const access = mcpAccess.getStore();
    if (!access) throw new UnauthorizedException("MCP-authenticatie ontbreekt.");
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      res.status(405).json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Stateless MCP gebruikt POST." } });
      return;
    }
    if (Buffer.byteLength(JSON.stringify(req.body ?? null)) > 131072) {
      res.status(413).json({ message: "MCP-aanvraag is te groot (maximaal 128 KiB)." });
      return;
    }
    const server = createPortalMcpServer(access);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }
}
