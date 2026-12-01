"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { getSupabase } from "@/lib/supabase/browser";
import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth } from "@/lib/supabase/session";

export function UserMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
  const email = auth.session?.user.email;
  const onPage = pathname === "/mypage";

  async function logout() {
    await getSupabase().auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      {onPage ? (
        email ? (
          <span className="hidden max-w-40 truncate text-xs text-muted-foreground sm:inline" title={email}>
            {email}
          </span>
        ) : null
      ) : (
        <Link href="/mypage" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <UserRound />
          <span className="hidden sm:inline">마이페이지</span>
        </Link>
      )}
      <Button type="button" variant="ghost" size="sm" onClick={() => void logout()}>
        로그아웃
      </Button>
    </div>
  );
}
