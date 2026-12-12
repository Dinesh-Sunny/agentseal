"use client";
// One poll for every /live page: the summary lives here, pages read it with useLive().

import { createContext, useCallback, useContext, useEffect, useState } from "react";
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
  const load = useCallback(() => agent<{ summary: LiveSummary }>({ action: "summary" }).then((r) => setS(r.summary)), []);
  useEffect(() => {
    load();
    const id = setInterval(load, 1000);
    return () => clearInterval(id);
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
