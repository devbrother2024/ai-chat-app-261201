import type { Session } from "@supabase/supabase-js";

import { getSupabase } from "@/lib/supabase/browser";

const listeners = new Set<() => void>();

const SERVER_AUTH = { ready: false, session: null as Session | null };
let snapshot = SERVER_AUTH;
let listening = false;

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  listenForAuth();
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthSnapshot() {
  return snapshot;
}

export function getServerAuthSnapshot() {
  return SERVER_AUTH;
}

export async function requireUserId() {
  const supabase = getSupabase();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user?.id || user.is_anonymous) throw new Error("로그인이 필요합니다.");
  return user.id;
}

export async function getAccessToken() {
  const {
    data: { session },
  } = await getSupabase().auth.getSession();
  return session?.access_token ?? null;
}

export function authRedirectTo() {
  return `${window.location.origin}/auth/callback`;
}

export function listenForAuth() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const supabase = getSupabase();

  void supabase.auth.getSession().then(({ data }) => {
    snapshot = { ready: true, session: usableSession(data.session) };
    emit();
  });

  supabase.auth.onAuthStateChange((event, session) => {
    snapshot = { ready: true, session: usableSession(session) };
    emit();
    if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
      void import("@/lib/supabase/hydrate").then(({ handleAuthEvent }) => {
        handleAuthEvent(event);
      });
    }
  });
}

function usableSession(session: Session | null) {
  const user = session?.user;
  if (!user?.id || user.is_anonymous) return null;
  return session;
}

function emit() {
  for (const listener of listeners) listener();
}
