export function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/invalid login credentials/i.test(message)) return "이메일 또는 비밀번호가 올바르지 않습니다.";
  if (/email not confirmed/i.test(message)) return "이메일 확인이 끝나지 않았습니다. 받은 편지함의 링크를 눌러 주세요.";
  if (/user already registered/i.test(message)) return "이미 가입된 이메일입니다.";
  if (/password/i.test(message) && /at least|characters/i.test(message)) {
    return "비밀번호는 6자 이상이어야 합니다.";
  }
  if (/should be different|same password/i.test(message)) return "지금과 다른 비밀번호를 입력해 주세요.";
  if (/invalid email/i.test(message)) return "이메일 형식을 확인해 주세요.";
  if (/rate limit|too many/i.test(message)) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  return message.trim() || "요청을 처리하지 못했습니다.";
}
