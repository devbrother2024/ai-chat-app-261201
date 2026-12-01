"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/lib/supabase/auth-error";
import { getSupabase } from "@/lib/supabase/browser";
import { authRedirectTo } from "@/lib/supabase/session";

type AuthFormProps = {
  mode: "login" | "signup";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signup = mode === "signup";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = getSupabase();
      if (signup) {
        const { data, error: nextError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: authRedirectTo() },
        });
        if (nextError) throw nextError;
        if (data.session) {
          router.replace("/");
          return;
        }
        setNotice("확인 메일을 보냈습니다. 링크를 누른 뒤 로그인해 주세요.");
        return;
      }

      const { error: nextError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (nextError) throw nextError;
      router.replace("/");
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell flex h-dvh items-center justify-center bg-background px-4">
      <div className="app-chrome w-full max-w-sm rounded-2xl border bg-background p-6 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-medium">{signup ? "회원가입" : "로그인"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {signup ? "이메일 확인 후 채팅을 사용할 수 있습니다." : "가입한 이메일로 로그인하세요."}
            </p>
          </div>
          <ThemeToggle />
        </div>

        <form className="flex flex-col gap-3" onSubmit={(event) => void handleSubmit(event)}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">이메일</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">비밀번호</Label>
            <Input
              id="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
          <Button type="submit" disabled={busy}>
            {busy ? "처리 중" : signup ? "가입하기" : "로그인"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          {signup ? (
            <>
              이미 계정이 있으면{" "}
              <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
                로그인
              </Link>
            </>
          ) : (
            <>
              계정이 없으면{" "}
              <Link href="/signup" className="text-foreground underline-offset-4 hover:underline">
                회원가입
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
