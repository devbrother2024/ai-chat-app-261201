"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { authErrorMessage } from "@/lib/supabase/auth-error";
import { getSupabase } from "@/lib/supabase/browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    const code = new URLSearchParams(window.location.search).get("code");
    let finished = false;

    function succeed() {
      if (finished) return;
      finished = true;
      router.replace("/");
    }

    if (code) {
      void supabase.auth.exchangeCodeForSession(code).then(({ error: nextError }) => {
        if (nextError) {
          setError(authErrorMessage(nextError));
          return;
        }
        succeed();
      });
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && !session.user.is_anonymous) succeed();
    });

    void supabase.auth.getSession().then(({ data: current }) => {
      if (current.session?.user && !current.session.user.is_anonymous) succeed();
    });

    const timer = window.setTimeout(() => {
      if (!finished) setError("세션을 확인하지 못했습니다. 메일의 링크를 다시 열어 주세요.");
    }, 8000);

    return () => {
      finished = true;
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, [router]);

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-2 px-4 text-center">
      <p className="text-sm text-muted-foreground">{error ?? "로그인을 확인하는 중"}</p>
    </div>
  );
}
