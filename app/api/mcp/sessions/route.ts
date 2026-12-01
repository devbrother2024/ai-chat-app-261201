import { jsonError, mcpError } from "@/lib/mcp/errors";
import { mcpResponse } from "@/lib/mcp/http";
import { parseConnectBody } from "@/lib/mcp/parse";
import { openSession } from "@/lib/mcp/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(mcpError("BAD_REQUEST", "요청 본문을 확인해 주세요."));
  }

  return mcpResponse(() => openSession(parseConnectBody(body)));
}
