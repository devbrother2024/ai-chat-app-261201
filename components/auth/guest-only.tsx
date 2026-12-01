"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth } from "@/lib/supabase/session";

export function GuestOnly({ children }: { children: ReactNode }) {
  const router = useRouter();
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);

  useEffect(() => {
    if (auth.ready && auth.session) router.replace("/");
  }, [auth.ready, auth.session, router]);

  if (!auth.ready) {
    return (
      <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">세션을 확인하는 중</div>
    );
  }

  if (auth.session) return null;
  return children;
}
