"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth } from "@/lib/supabase/session";

export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);

  useEffect(() => {
    if (!auth.ready) return;
    if (!auth.session) router.replace("/login");
  }, [auth.ready, auth.session, router]);

  if (!auth.ready) {
    return (
      <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">세션을 확인하는 중</div>
    );
  }

  if (!auth.session) {
    return (
      <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">로그인 페이지로 이동하는 중</div>
    );
  }
  return children;
}
