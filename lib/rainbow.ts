export const RAINBOW_KEY = "ai-chat-app:rainbow";

const listeners = new Set<() => void>();

export function subscribeRainbow(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getRainbowSnapshot() {
  return localStorage.getItem(RAINBOW_KEY) === "on";
}

export function getServerRainbowSnapshot() {
  return false;
}

export function setRainbow(on: boolean) {
  localStorage.setItem(RAINBOW_KEY, on ? "on" : "off");
  document.documentElement.classList.toggle("rainbow", on);
  for (const listener of listeners) listener();
}

export function toggleRainbow() {
  setRainbow(!getRainbowSnapshot());
}
