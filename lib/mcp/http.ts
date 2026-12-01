import { jsonError, McpRequestError, toMcpError } from "@/lib/mcp/errors";

export async function mcpResponse<T>(run: () => Promise<T>) {
  try {
    return Response.json(await run());
  } catch (error) {
    if (!(error instanceof McpRequestError)) console.error("[mcp] request failed");
    return jsonError(toMcpError(error));
  }
}
