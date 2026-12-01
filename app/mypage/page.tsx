import type { Metadata } from "next";

import { AccountScreen } from "@/components/auth/account-screen";
import { AuthGate } from "@/components/auth/auth-gate";

export const metadata: Metadata = {
  title: "마이페이지",
  description: "계정 정보와 비밀번호를 관리합니다.",
};

export default function MyPage() {
  return (
    <AuthGate>
      <AccountScreen />
    </AuthGate>
  );
}
