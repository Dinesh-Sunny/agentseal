"use client";
// Every signed decision ledge's agent made, newest first. Our own build of the pattern from affectUI's
// Agent Ledger docs (action, target, system, relative time, before -> after). Difference: on-chain
// payments can't be undone, so rows show "final" plus a Verify action instead of Undo.

import Link from "next/link";
import { useState } from "react";
import type { LiveSummary } from "@/lib/live/engine";
import { C } from "./palette";
import { useNow } from "./LiveProvider";
import { ago } from "./ui";

type Entry = LiveSummary["ledger"][number];
const TONE: Record<string, { c: string; t: string }> = { allow: { c: C.good, t: "allowed" }, deny: { c: C.crit, t: "denied" }, ask: { c: C.warn, t: "asked owner" } };

export function AgentLedger({ entries, onVerify, selected }: { entries: Entry[]; onVerify: (id: string) => void; selected?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const now = useNow(5000);
  if (!entries.length) return <div className="grid h-32 place-items-center rounded-2xl border border-dashed border-[#dcdbd5] text-sm text-[#9a9992]">No signed records yet</div>;
  return (
    <ol className="grid gap-1">
      {entries.map((e) => {
        const tone = TONE[e.answer] ?? TONE.ask;
        const linked = hover && entries.find((x) => x.id === hover)?.interactionId === e.interactionId;
        return (
          <li key={e.id} onMouseEnter={() => setHover(e.id)} onMouseLeave={() => setHover(null)}
            className={`grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 transition ${selected === e.id ? "bg-[#eef6f1]" : linked ? "bg-[#f6f6f3]" : ""}`}>
            <span className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: tone.c }} aria-label={tone.t}>{e.answer === "allow" ? "✓" : e.answer === "deny" ? "✕" : "!"}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold">{e.tool === "refund" ? "Refund" : e.tool === "create_discount" ? "Discount" : e.tool}</span>
                <span className="text-[#6b6a64]">{tone.t}</span>
                <span className="font-mono text-[11px] text-[#9a9992]">{e.id}</span>
                <span className="text-[11px] text-[#9a9992]">· {e.devnet ? "Solana devnet" : "devnet (mock)"} · {ago(e.time, now)}</span>
              </div>
              <div className="mt-0.5 truncate text-xs text-[#55544f]">
                {e.amount ? (
                  <>wallet <b className="tabular-nums">{e.balanceBefore}</b> → <b className="tabular-nums">{e.balanceAfter}</b> USDC · {e.rule}</>
                ) : (
                  <>{e.rule} · {e.reason}</>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {e.devnet ? (
                <a href={`https://explorer.solana.com/tx/${e.devnet}?cluster=devnet`} target="_blank" rel="noreferrer" className="rounded-full bg-[#eef3fb] px-2 py-0.5 text-[10px] font-semibold text-[#257de0] hover:underline">devnet ↗</a>
              ) : (
                <span className="rounded-full bg-[#f1f0ec] px-2 py-0.5 text-[10px] font-semibold text-[#6b6a64]" title="On-chain records can't be undone">final</span>
              )}
              <Link href={`/live/run/${e.interactionId}`} className="rounded-full px-2.5 py-1 text-xs font-medium hover:bg-[#f1f0ec]">Run</Link>
              <button onClick={() => onVerify(e.id)} className="rounded-full bg-[#1a1a1a] px-2.5 py-1 text-xs font-medium text-white hover:bg-black">Verify</button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
