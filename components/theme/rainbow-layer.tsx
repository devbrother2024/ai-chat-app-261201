"use client";

import { useEffect, useSyncExternalStore } from "react";

import { RainbowBackdrop } from "@/components/chat/rainbow-backdrop";
import {
  getRainbowSnapshot,
  getServerRainbowSnapshot,
  subscribeRainbow,
} from "@/lib/rainbow";

export function RainbowLayer() {
  const on = useSyncExternalStore(subscribeRainbow, getRainbowSnapshot, getServerRainbowSnapshot);

  useEffect(() => {
    document.documentElement.classList.toggle("rainbow", on);
  }, [on]);

  if (!on) return null;
  return <RainbowBackdrop />;
}
