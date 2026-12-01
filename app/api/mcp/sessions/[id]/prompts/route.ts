import { jsonError, mcpError } from "@/lib/mcp/errors";
import { mcpResponse } from "@/lib/mcp/http";
import { parsePromptGet } from "@/lib/mcp/parse";
import { sessionClient } from "@/lib/mcp/session";
import { getRequestUser, unauthorizedResponse } from "@/lib/supabase/require-user";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getRequestUser(request))) return unauthorizedResponse();
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(mcpError("BAD_REQUEST", "요청 본문을 확인해 주세요."));
  }

  return mcpResponse(async () => {
    const client = sessionClient(id);
    const prompt = parsePromptGet(body);
    return client.getPrompt({ name: prompt.name, arguments: prompt.arguments });
  });
}
