import { createClient, type User } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database";

export async function getRequestUser(request: Request): Promise<User | null> {
  const token = bearerToken(request);
  if (!token) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;

  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  const user = data.user;
  if (error || !user || user.is_anonymous || !user.email_confirmed_at) return null;
  return user;
}

export function unauthorizedResponse() {
  return Response.json(
    { code: "UNAUTHORIZED", message: "로그인이 필요합니다.", retryable: false },
    { status: 401 },
  );
}

function bearerToken(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}
