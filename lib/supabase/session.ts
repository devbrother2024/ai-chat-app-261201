import { getSupabase } from "@/lib/supabase/browser";

export async function ensureUserId() {
  const supabase = getSupabase();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user.id) return session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error("익명 로그인에 실패했습니다.");
  return data.user.id;
}
