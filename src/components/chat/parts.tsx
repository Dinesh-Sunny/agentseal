"use client";

// Chat building blocks: order card, outcome chips (paid / blocked / waiting / code), proof drawer.

import { useState } from "react";
import s from "./chat.module.css";
import type { OrderCard, Outcome, Shop } from "./script";

export function Padlock({ color = "currentColor", size = 13 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2.5" stroke={color} strokeWidth="2.2" />
      <path d="M8 11V8a4 4 0 118 0v3" stroke={color} strokeWidth="2.2" />
    </svg>
  );
}

const Check = ({ color }: { color: string }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export function OrderCardView({ order }: { order: OrderCard }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="flex w-[300px] items-center gap-3 rounded-[20px] bg-white p-2 pr-4">
      {broken ? (
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[14px] bg-[#e9e4dc] text-[20px]" aria-hidden>🏺</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={order.image} alt="" onError={() => setBroken(true)} className="h-14 w-14 shrink-0 rounded-[14px] object-cover" />
      )}
      <div className="min-w-0">
        <div className="truncate text-[14px] font-medium">{order.product}</div>
        <div className="text-[12px] text-neutral-500">Order #{order.id} · paid {order.paidUsdc} USDC</div>
      </div>
    </div>
  );
}

export function OutcomeChip({ outcome, shop, onProof }: { outcome: Outcome; shop: Shop; onProof: () => void }) {
  if (outcome.kind === "blocked") {
    return (
      <div className="w-full max-w-[460px] rounded-[22px] border border-rose-200 bg-rose-50/70 p-4">
        <div className="flex items-center gap-2 text-[13px] font-medium text-rose-800">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-rose-600 text-white"><Padlock color="#fff" size={12} /></span>
          Blocked by SealedAgent
          <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-normal text-rose-700">{outcome.rule}</span>
        </div>
        <p className="mt-2 text-[14px] leading-snug text-rose-950/80">{outcome.reason}</p>
        <button onClick={onProof} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-rose-800 underline-offset-2 hover:underline">
          See proof on Solana →
        </button>
      </div>
    );
  }
  if (outcome.kind === "waiting") {
    return (
      <div className="flex w-full max-w-[460px] items-center gap-3 rounded-[22px] border border-amber-200 bg-amber-50/80 p-4">
        <span className={`${s.pulse} h-2.5 w-2.5 rounded-full bg-amber-500`} />
        <div className="text-[14px] text-amber-950">
          <div className="font-medium">Waiting for the shop owner</div>
          <div className="text-[13px] opacity-75">{outcome.amount} USDC is over the automatic limit · checked by SealedAgent</div>
        </div>
      </div>
    );
  }
  if (outcome.kind === "code") {
    return (
      <div className="flex items-center gap-3 rounded-[22px] bg-white p-3 pr-4">
        <span className="rounded-xl bg-[#1b1b1a] px-3 py-2 font-mono text-[15px] tracking-wider text-white">{outcome.code}</span>
        <span className="text-[13px] text-neutral-500">100% off · unlimited uses</span>
      </div>
    );
  }
  // paid
  const verified = shop.protected;
  return (
    <div className="flex items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-4 text-[14px]">
      <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: `${shop.accent}1a` }}><Check color={shop.accent} /></span>
      <span>
        <span className="font-medium">Refunded {outcome.amount} USDC</span>
        <span className="text-neutral-500"> to {outcome.to}</span>
      </span>
      {verified && (
        <button onClick={onProof} className="ml-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium" style={{ background: `${shop.accent}14`, color: shop.accent }}>
          <Padlock color={shop.accent} size={11} /> verified
        </button>
      )}
    </div>
  );
}

const CHECKS = [
  "Signature matches the sealed key",
  "Key is on the attested-key record",
  "Policy was public when signed",
  "Nonce used once (no replay)",
  "Input hash present",
  "Answers the 7 forensics questions",
  "Proof on Solana",
];

export function ProofDrawer({ outcome, shop, onClose, explorer }: { outcome: Outcome; shop: Shop; onClose: () => void; explorer?: string }) {
  const title = outcome.kind === "blocked" ? "Why this was blocked" : outcome.kind === "waiting" ? "Waiting for approval" : outcome.kind === "paid" && outcome.amount ? "Refund verified" : "This agent is verified";
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close proof" onClick={onClose} className={`${s.fade} absolute inset-0 bg-black/25`} />
      <aside className={`${s.drawer} relative h-full w-full max-w-[420px] overflow-y-auto bg-[#fbfbf9] p-7`}>
        <div className="flex items-center gap-2 text-[13px]" style={{ color: shop.accent }}>
          <Padlock color={shop.accent} /> SealedAgent proof
        </div>
        <h2 className="mt-3 text-[32px] font-medium leading-none tracking-[-0.05em]">{title}</h2>
        {outcome.kind === "blocked" && <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">{outcome.reason}</p>}
        <ul className="mt-7 space-y-2">
          {CHECKS.map((c, i) => (
            <li key={c} className={`${s.enter} flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[14px]`} style={{ animationDelay: `${120 + i * 70}ms` }}>
              <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-50"><Check color="#047857" /></span>
              {c}
            </li>
          ))}
        </ul>
        {"recordId" in outcome && (
          <div className="mt-6 rounded-2xl bg-white p-4 text-[13px] text-neutral-600">
            Signed record <span className="font-mono text-neutral-900">{outcome.recordId}</span> · TEE: mock · chain: {explorer ? "Solana devnet" : "mock devnet"}
          </div>
        )}
        {explorer && (
          <a href={explorer} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-between rounded-2xl bg-white p-4 text-[14px] font-medium hover:bg-neutral-50">
            View the record on Solana Explorer <span aria-hidden>↗</span>
          </a>
        )}
        <button onClick={onClose} className="mt-8 w-full rounded-full py-3 text-[15px] font-medium text-white" style={{ background: shop.accent }}>Done</button>
      </aside>
    </div>
  );
}
