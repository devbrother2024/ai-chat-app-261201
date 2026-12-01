import { AuthGate } from "@/components/auth/auth-gate";
import { ChatScreen } from "@/components/chat/chat-screen";

export default function Home() {
  const model = process.env.GEMINI_MODEL?.trim() || process.env.LLM_MODEL?.trim() || "gemini";

  return (
    <AuthGate>
      <ChatScreen model={model} />
    </AuthGate>
  );
}
