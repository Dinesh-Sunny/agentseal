"use client";
// How much Ollie may do without asking. Our own build of the pattern from affectUI's Autonomy Dial
// docs (three stops, list of actions with risk, locks pin an action to "always ask", arrow keys).
// SealedAgent twist: a change is a public rule change that waits before it applies.

import { useState } from "react";
import { C } from "./palette";

export const LEVELS = [
  { cap: 0, name: "Always ask", note: "Every refund waits for you" },
  { cap: 15, name: "Ask above 15", note: "Small refunds run, bigger ones ask" },
  { cap: 100, name: "Full auto", note: "Up to the daily cap, no asking" },
];

const ACTIONS = [
  { id: "small", label: "Refund up to 15 USDC", detail: "to the wallet that paid", risk: "safe", amount: 15 },
  { id: "large", label: "Refund over 15 USDC", detail: "e.g. the 40 USDC vase trio", risk: "risky", amount: 40 },
  { id: "supplier", label: "Pay Claybox", detail: "known supplier only", risk: "risky", amount: 30 },
  { id: "new-wallet", label: "Pay a new wallet", detail: "blocked by R2 at every level", risk: "destructive", amount: Infinity },
  { id: "discount", label: "Create a discount", detail: "max 15%, one use (R5)", risk: "safe", amount: 0 },
] as const;
const RISK = { safe: { c: C.good, t: "safe" }, risky: { c: "#b45309", t: "risky" }, destructive: { c: C.crit, t: "never" } };

export function AutonomyDial({ cap, pending, onPropose }: { cap: number; pending?: number; onPropose: (cap: number) => void }) {
  const current = LEVELS.findIndex((l) => l.cap === cap);
  const [level, setLevel] = useState(current < 0 ? 1 : current);
  const [locks, setLocks] = useState<string[]>([]);
  const lv = LEVELS[level];
  const runs = (a: (typeof ACTIONS)[number]) => a.risk !== "destructive" && !locks.includes(a.id) && a.amount <= lv.cap;

  return (
    <div>
      <div role="radiogroup" aria-label="Autonomy level" className="relative grid grid-cols-3 rounded-2xl bg-[#f1f0ec] p-1" onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          setLevel((v) => Math.min(2, v + 1));
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          setLevel((v) => Math.max(0, v - 1));
        }
      }}>
        <span className="absolute inset-y-1 w-[calc((100%-8px)/3)] rounded-xl bg-white shadow-sm transition-transform duration-300" style={{ transform: `translateX(${level * 100}%)`, left: 4 }} />
        {LEVELS.map((l, i) => (
          <button key={l.name} role="radio" aria-checked={i === level} tabIndex={i === level ? 0 : -1} onClick={() => setLevel(i)} className={`relative z-[1] rounded-xl px-2 py-2 text-xs font-semibold transition ${i === level ? "" : "text-[#6b6a64]"}`}>
            {l.name}
            {i === current && <span className="block text-[10px] font-normal text-[#9a9992]">live now</span>}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[#6b6a64]">{lv.note}</p>
      <ul className="mt-3 grid gap-1">
        {ACTIONS.map((a) => {
          const ok = runs(a);
          const locked = locks.includes(a.id);
          return (
            <li key={a.id} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-[#f6f6f3]">
              <span className="w-12 text-[10px] font-bold uppercase tracking-wide" style={{ color: RISK[a.risk].c }}>{RISK[a.risk].t}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{a.label}</span>
                <span className="block text-[11px] text-[#9a9992]">{a.detail}</span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ok ? "bg-[#dff3e3] text-[#0b6b1d]" : a.risk === "destructive" ? "bg-[#fde4e4] text-[#a32020]" : "bg-[#fff4d6] text-[#8a5a00]"}`}>
                {ok ? "✓ runs" : a.risk === "destructive" ? "✕ blocked" : "! asks you"}
              </span>
              {a.risk !== "destructive" && (
                <button aria-pressed={locked} aria-label={`Always ask for ${a.label}`} onClick={() => setLocks((l) => (locked ? l.filter((x) => x !== a.id) : [...l, a.id]))}
                  className={`grid size-7 place-items-center rounded-full transition ${locked ? "bg-[#1a1a1a] text-white" : "text-[#9a9992] hover:bg-[#ecebe6]"}`}>
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="11" width="14" height="10" rx="2" /><path d={locked ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V8a4 4 0 0 1 7.5-2"} /></svg>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button
        disabled={level === current || pending !== undefined}
        onClick={() => onPropose(lv.cap)}
        className="mt-3 w-full rounded-full bg-[#1a1a1a] py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:bg-[#d6d5cf]"
      >
        {pending !== undefined ? "A change is already waiting" : level === current ? "This is the live level" : `Propose "${lv.name}" publicly`}
      </button>
      <p className="mt-1.5 text-center text-[11px] text-[#9a9992]">Locks are a local preview. Level changes are public and wait before they apply.</p>
    </div>
  );
}
