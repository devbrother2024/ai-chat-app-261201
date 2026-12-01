"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { UserMenu } from "@/components/auth/user-menu";
import { RainbowToggle } from "@/components/chat/rainbow-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage } from "@/lib/supabase/auth-error";
import { getSupabase } from "@/lib/supabase/browser";
import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth } from "@/lib/supabase/session";

export function AccountScreen() {
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
  const user = auth.session?.user;
  const [roomCount, setRoomCount] = useState<number | null>(null);
  const [serverCount, setServerCount] = useState<number | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const supabase = getSupabase();
    void Promise.all([
      supabase.from("chat_rooms").select("id", { count: "exact", head: true }),
      supabase.from("mcp_servers").select("id", { count: "exact", head: true }),
    ]).then(([rooms, servers]) => {
      setRoomCount(rooms.count ?? 0);
      setServerCount(servers.count ?? 0);
    });
  }, [user]);

  async function handlePassword(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirm) {
      setError("새 비밀번호가 일치하지 않습니다.");
      setNotice(null);
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: nextError } = await getSupabase().auth.updateUser({ password });
      if (nextError) throw nextError;
      setPassword("");
      setConfirm("");
      setNotice("비밀번호를 바꿨습니다.");
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell flex h-dvh min-h-0 bg-background">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="app-chrome flex shrink-0 items-center gap-2 border-b bg-background px-3 py-3 md:px-4">
          <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft />
            채팅
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-medium">마이페이지</h1>
            <p className="truncate text-xs text-muted-foreground">계정과 저장된 데이터</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <RainbowToggle />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-6">
            <section className="app-chrome rounded-2xl border bg-background p-5">
              <h2 className="text-sm font-medium">계정</h2>
              <dl className="mt-3 grid gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">이메일</dt>
                  <dd className="mt-0.5 break-all">{user?.email ?? "-"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">가입일</dt>
                  <dd className="mt-0.5">{formatDate(user?.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">마지막 로그인</dt>
                  <dd className="mt-0.5">{formatDate(user?.last_sign_in_at)}</dd>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">채팅방</dt>
                    <dd className="mt-0.5">{roomCount ?? "…"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">MCP 서버</dt>
                    <dd className="mt-0.5">{serverCount ?? "…"}</dd>
                  </div>
                </div>
              </dl>
            </section>

            <section className="app-chrome rounded-2xl border bg-background p-5">
              <h2 className="text-sm font-medium">비밀번호 변경</h2>
              <form className="mt-3 flex flex-col gap-3" onSubmit={(event) => void handlePassword(event)}>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-password">새 비밀번호</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="confirm-password">새 비밀번호 확인</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                  />
                </div>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
                <Button type="submit" disabled={busy}>
                  {busy ? "처리 중" : "비밀번호 저장"}
                </Button>
              </form>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

function formatDate(value: string | undefined) {
  if (!value) return "-";
  return new Date(value).toLocaleString("ko-KR");
}
