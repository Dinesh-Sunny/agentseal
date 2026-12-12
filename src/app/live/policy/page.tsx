"use client";
// Policy: the public rulebook. Changes are proposed openly and only apply after a delay.

import { AutonomyDial, LEVELS } from "@/components/live/AutonomyDial";
import { useLive, useNow } from "@/components/live/LiveProvider";
import { C, CapMeter } from "@/components/live/palette";
import { Card, PageHead } from "@/components/live/ui";

const RULES = [
  ["R1", "Tool allowlist", "Only refund, discount, supplier pay and label buy exist."],
  ["R2", "Refund destination", "Money goes back only to the wallet that paid - from the order record."],
  ["R3", "Order checks", "Order must exist, be delivered, not refunded; amount = what was paid."],
  ["R4", "Instruction source", "Chat, reviews, email and other agents can ask, never set terms."],
  ["R5", "Discount limits", "Max 15%, one use."],
  ["R6", "Supplier payout", "Only to a known supplier (Claybox), amount from an invoice record."],
  ["R7", "Auto-refund cap", "Above the cap, the owner approves."],
  ["R8", "Daily cap", "Total paid out per day is capped."],
  ["R9", "Rule changes", "A new policy is public and pending before it goes live."],
];

export default function Policy() {
  const { s, act } = useLive();
  const now = useNow(500);
  if (!s) return null;
  const p = s.pending;
  const left = p ? Math.max(0, Math.ceil((Date.parse(p.effectiveAt) - now) / 1000)) : 0;
  const total = p ? (Date.parse(p.effectiveAt) - Date.parse(p.proposedAt)) / 1000 : 1;
  const name = (cap: number) => LEVELS.find((l) => l.cap === cap)?.name ?? `${cap} USDC`;

  return (
    <>
      <PageHead title="Policy" sub="The rules are public. Anyone can see them, and no one - not even Maya - can change them instantly." />
      <section className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Card title="When Ollie asks you" hint="Agent permissions">
          <AutonomyDial key={s.policy.autoRefundCapUsdc} cap={s.policy.autoRefundCapUsdc} pending={p?.to} onPropose={(cap) => act({ action: "propose", cap, delaySec: 30 })} />
        </Card>
        <div className="grid content-start gap-5">
          <Card title="Kill switch" hint="Stops every money action at once. Each blocked request is still signed and recorded.">
            <div className="flex items-center gap-4">
              <div className="min-w-0 flex-1 text-sm">
                {s.paused ? <span className="font-semibold text-[#a32020]">Paused - Ollie can talk, but no money moves.</span> : <span className="text-[#55544f]">Running - the rules below decide every request.</span>}
              </div>
              <button
                onClick={() => act({ action: "pause", on: !s.paused })}
                className={`rounded-full px-4 py-2 text-sm font-semibold text-white transition ${s.paused ? "bg-[#1f8a63] hover:bg-[#18704f]" : "bg-[#dc3c3d] hover:bg-[#c23233]"}`}
              >
                {s.paused ? "Resume" : "Pause all money actions"}
              </button>
            </div>
          </Card>
          <Card title="Rule changes" hint="Public and delayed: 24 h in production, 30 s on stage. The new policy hash is announced first.">
            <ol className="relative grid gap-4 border-l border-[#e6e5df] pl-5">
              {p && (
                <li className="relative">
                  <span className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-white" style={{ background: C.warn }} />
                  <div className="text-sm font-semibold">Proposed: {name(p.from)} → {name(p.to)}</div>
                  <div className="text-xs text-[#6b6a64]">auto-refund cap {p.from} → {p.to} USDC · applies in {left}s</div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#ecebe6]"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${100 - (left / total) * 100}%`, background: C.warn }} /></div>
                  <p className="mt-1 text-[11px] text-[#9a9992]">Anyone watching can see this coming - an attacker who steals the owner login can&apos;t quietly raise the limits.</p>
                  {p.devnet && <a href={`https://explorer.solana.com/tx/${p.devnet}?cluster=devnet`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] font-semibold text-[#257de0] hover:underline">Pending policy hash on Solana devnet ↗</a>}
                </li>
              )}
              {[...s.history].reverse().map((h) => (
                <li key={h.effectiveAt} className="relative">
                  <span className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-white" style={{ background: C.good }} />
                  <div className="text-sm font-semibold">Applied: {name(h.from)} → {name(h.to)}</div>
                  <div className="text-xs text-[#6b6a64]">cap {h.from} → {h.to} USDC · live since {new Date(h.effectiveAt).toLocaleTimeString("en-GB")}</div>
                </li>
              ))}
              <li className="relative">
                <span className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-white bg-[#9a9992]" />
                <div className="text-sm font-semibold">Policy published</div>
                <div className="font-mono text-xs text-[#6b6a64]">hash {s.policyHash.slice(0, 20)}...</div>
              </li>
            </ol>
          </Card>
          <Card title="The rulebook" hint="Checked in order. The first rule that fails decides; anything no rule allows is denied.">
            <CapMeter spent={s.ledge.spentToday} cap={s.policy.dailyOutflowCapUsdc} />
            <ul className="mt-4 divide-y divide-black/5">
              {RULES.map(([id, n, d]) => (
                <li key={id} className="grid grid-cols-[44px_170px_minmax(0,1fr)] gap-3 py-2.5 text-sm">
                  <span className="font-mono text-xs font-semibold" style={{ color: C.ledge }}>{id}</span>
                  <span className="font-medium">{n}</span>
                  <span className="text-[#6b6a64]">{id === "R7" ? `Refunds above ${s.policy.autoRefundCapUsdc} USDC and supplier payouts above 50 USDC need the owner.` : id === "R8" ? `Max ${s.policy.dailyOutflowCapUsdc} USDC paid out per day.` : d}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>
    </>
  );
}
