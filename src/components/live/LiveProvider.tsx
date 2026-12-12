"use client";
// One poll for every /live page: the summary lives here, pages read it with useLive().

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { LiveSummary } from "@/lib/live/engine";

export async function agent<T = { ok: boolean }>(body: object): Promise<T> {
  const res = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.json() as Promise<T>;
}

type Ctx = { s: LiveSummary | null; act: (body: object) => Promise<void> };
const LiveCtx = createContext<Ctx>({ s: null, act: async () => {} });
export const useLive = () => useContext(LiveCtx);

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<LiveSummary | null>(null);
  const etag = useRef<string | undefined>(undefined);
  // Re-render only when the summary changed (server answers `same` otherwise).
  const load = useCallback(
    () =>
      agent<{ summary?: LiveSummary; etag?: string; same?: boolean }>({ action: "summary", etag: etag.current }).then((r) => {
        if (r.same || !r.summary) return;
        etag.current = r.etag;
        setS(r.summary);
      }),
    [],
  );
  useEffect(() => {
    load();
    // Poll every second while the tab is visible; catch up at once when it comes back.
    const id = setInterval(() => document.visibilityState === "visible" && load(), 1000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => (clearInterval(id), document.removeEventListener("visibilitychange", onShow));
  }, [load]);
  const act = useCallback(
    async (body: object) => {
      await agent(body);
      await load();
    },
    [load],
  );
  return <LiveCtx.Provider value={{ s, act }}>{children}</LiveCtx.Provider>;
}

/** A ticking clock. Starts at 0 so prerendering stays deterministic (Cache Components). */
export function useNow(every = 500) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, every);
    return () => (clearTimeout(first), clearInterval(id));
  }, [every]);
  return now;
}
