import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";
import { GuestOnly } from "@/components/auth/guest-only";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <GuestOnly>
      <AuthForm mode="login" />
    </GuestOnly>
  );
}
