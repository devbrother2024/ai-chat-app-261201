"use client";

import { Sparkles } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  getRainbowSnapshot,
  getServerRainbowSnapshot,
  subscribeRainbow,
  toggleRainbow,
} from "@/lib/rainbow";

export function RainbowToggle() {
  const on = useSyncExternalStore(subscribeRainbow, getRainbowSnapshot, getServerRainbowSnapshot);

  return (
    <Button
      type="button"
      variant={on ? "default" : "ghost"}
      size="icon"
      aria-label={on ? "무지개 배경 끄기" : "무지개 배경 켜기 (실험)"}
      aria-pressed={on}
      title="실험: 무지개 배경"
      onClick={toggleRainbow}
    >
      <Sparkles />
    </Button>
  );
}
