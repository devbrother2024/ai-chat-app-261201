import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";
import { GuestOnly } from "@/components/auth/guest-only";

export const metadata: Metadata = { title: "회원가입" };

export default function SignupPage() {
  return (
    <GuestOnly>
      <AuthForm mode="signup" />
    </GuestOnly>
  );
}
