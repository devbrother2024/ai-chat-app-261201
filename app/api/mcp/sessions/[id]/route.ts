import { fail, jsonError, mcpError } from "@/lib/mcp/errors";
import { mcpResponse } from "@/lib/mcp/http";
import { closeSession, readSession } from "@/lib/mcp/session";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id) return jsonError(mcpError("BAD_REQUEST"));
  return mcpResponse(async () => {
    const snapshot = await readSession(id);
    if (!snapshot) fail("NOT_FOUND");
    return snapshot;
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id) return jsonError(mcpError("BAD_REQUEST"));
  const closed = await closeSession(id);
  if (!closed) return jsonError(mcpError("NOT_FOUND"));
  return new Response(null, { status: 204 });
}
