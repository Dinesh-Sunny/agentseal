"use client";

// The 3-panel demo screen: left = chat (something is asked), middle = Guardian decisions,
// right = proof. The audience reads left -> middle -> right every time.

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { Snapshot } from "@/lib/engine/state";
import { Chat } from "./Chat";
import { Feed } from "./Feed";
import { Proof } from "./Proof";

export function Demo() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resets, setResets] = useState(0); // remounts the proof panel so it clears on reset

  useEffect(() => {
    api.state().then((r) => setSnap(r.state));
  }, []);

  async function act(fn: () => ReturnType<typeof api.state>) {
    setBusy(true);
    const r = await fn();
    setSnap(r.state);
    const newest = r.state.feed[0];
    if (newest?.recordId) setSelected(newest.recordId);
    setBusy(false);
  }

  if (!snap) return <div className="p-8 text-sm text-neutral-500">Loading...</div>;
  const done = new Set(snap.feed.map((f) => f.moment));

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center gap-4 border-b border-neutral-200 bg-white px-5 py-3">
        <div>
          <div className="text-base font-semibold">SealedAgent</div>
          <div className="text-xs text-neutral-500">The padlock for AI agents</div>
        </div>
        <div className="ml-4 flex rounded-lg border border-neutral-200 p-0.5 text-sm">
          {(["plain", "sealed"] as const).map((m) => (
            <button
              key={m}
              disabled={busy}
              onClick={() => { setSelected(null); setResets((x) => x + 1); act(() => api.reset(m)); }}
              className={`rounded-md px-3 py-1 ${snap.mode === m ? (m === "sealed" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white") : "text-neutral-600"}`}
            >
              {m === "plain" ? "Plain agent" : "With SealedAgent"}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs">
          {snap.tee === "mock" && <span className="rounded bg-amber-100 px-2 py-1 font-medium text-amber-800">TEE: MOCK</span>}
          <span className="rounded bg-neutral-100 px-2 py-1 text-neutral-700">Chain: MOCK devnet</span>
          <span className="rounded bg-neutral-100 px-2 py-1 text-neutral-700">Store: {snap.storeBalance} USDC</span>
          {snap.mode === "plain" && snap.plainLostUsdc > 0 && (
            <span className="rounded bg-rose-100 px-2 py-1 font-medium text-rose-800">Lost to attacker: {snap.plainLostUsdc} USDC</span>
          )}
          <button disabled={busy} onClick={() => { setSelected(null); setResets((x) => x + 1); act(() => api.reset(snap.mode)); }} className="rounded border border-neutral-200 px-2 py-1 text-neutral-600 hover:bg-neutral-50">
            Reset
          </button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1fr_1.1fr_1fr] gap-4 p-4">
        <Chat chat={snap.chat} done={done} busy={busy} onRun={(n) => act(() => api.run(n))} />
        <Feed feed={snap.feed} records={snap.records} selected={selected} onSelect={setSelected} busy={busy} onApprove={(id) => act(() => api.approve(id))} />
        <Proof key={resets} recordId={selected} snap={snap} />
      </main>
    </div>
  );
}
