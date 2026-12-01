import { fail, jsonError, mcpError } from "@/lib/mcp/errors";
import { mcpResponse } from "@/lib/mcp/http";
import { closeSession, readSession } from "@/lib/mcp/session";
import { getRequestUser, unauthorizedResponse } from "@/lib/supabase/require-user";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getRequestUser(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!id) return jsonError(mcpError("BAD_REQUEST"));
  return mcpResponse(async () => {
    const snapshot = await readSession(id);
    if (!snapshot) fail("NOT_FOUND");
    return snapshot;
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getRequestUser(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!id) return jsonError(mcpError("BAD_REQUEST"));
  const closed = await closeSession(id);
  if (!closed) return jsonError(mcpError("NOT_FOUND"));
  return new Response(null, { status: 204 });
}
