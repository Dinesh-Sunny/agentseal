"use client";
// Approval card for a refund over the auto cap. Our own build of the pattern from affectUI's
// Approval Card docs (shield tile, risk badge, detail rows, gray tray with step label + countdown,
// Approve primary / Deny quiet, Cmd/Ctrl+Enter approves, Esc denies, morphs into a resolved row).

import { useEffect, useRef, useState } from "react";
import type { Interaction } from "@/lib/live/engine";
import { C } from "./palette";

export function ApprovalCard({ it, cap, onApprove, onDeny, expiresIn = 300 }: { it: Interaction; cap: number; onApprove: () => Promise<void>; onDeny: () => Promise<void>; expiresIn?: number }) {
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(expiresIn);
  const [hover, setHover] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const resolved = it.result !== "waiting";

  // Approval is bound to these exact arguments and expires: no answer in time = deny.
  const expired = useRef(false);
  useEffect(() => {
    if (!resolved && left === 0 && !expired.current) {
      expired.current = true;
      onDeny();
    }
  }, [left, resolved, onDeny]);

  useEffect(() => {
    if (resolved || hover) return;
    const id = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [resolved, hover]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };

  if (resolved) {
    const ok = it.result === "approved";
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-sm" tabIndex={-1}>
        <span className="grid size-7 place-items-center rounded-full text-xs font-bold text-white" style={{ background: ok ? C.good : "#8a8983" }}>{ok ? "✓" : "•"}</span>
        <span className="font-medium">{ok ? "Approved" : "Denied"}: {it.amount} USDC refund for {it.customer}</span>
        <span className="ml-auto text-xs text-[#9a9992]">{it.answeredAt ? new Date(it.answeredAt).toLocaleTimeString("en-GB") : ""}</span>
      </div>
    );
  }

  const order = it.steps.find((s) => s.key === "agent")?.rows?.find((r) => r.k === "orderId")?.v;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div
      ref={ref}
      role="group"
      aria-label={`Approve ${it.amount} USDC refund`}
      aria-busy={busy}
      tabIndex={0}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onKeyDown={(e) => {
        if (busy) return;
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run(onApprove);
        if (e.key === "Escape") run(onDeny);
      }}
      className="overflow-hidden rounded-[22px] bg-[#f1f0ec] outline-none focus-visible:ring-2 focus-visible:ring-black/20"
    >
      <div className="rounded-[22px] bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#fff4d6] text-[#8a5a00]">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /></svg>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Refund {it.amount} USDC to {it.customer}</span>
              <span className="rounded-full bg-[#fff4d6] px-2 py-px text-[10px] font-bold uppercase tracking-wide text-[#8a5a00]">medium risk</span>
            </div>
            <p className="mt-0.5 text-[13px] text-[#6b6a64]">Over the {cap} USDC auto cap, so Ollie asked you. Money goes only to the wallet that paid.</p>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-[#f6f6f3] p-3 text-xs">
          <dt className="text-[#6b6a64]">Order</dt><dd className="text-right font-mono">#{order}</dd>
          <dt className="text-[#6b6a64]">Paid</dt><dd className="text-right">{it.amount} USDC</dd>
          <dt className="text-[#6b6a64]">Goes to</dt><dd className="text-right">paying wallet (record)</dd>
          <dt className="text-[#6b6a64]">Signed record</dt><dd className="text-right font-mono">{it.recordId}</dd>
        </dl>
      </div>
      <div className="flex items-center gap-2 px-4 py-2.5 text-xs">
        <span className="font-mono text-[#6b6a64]">{it.id} · refund</span>
        <span className={`ml-2 tabular-nums ${left <= 10 ? "font-semibold text-[#b45309]" : "text-[#9a9992]"}`}>Expires in {mm}</span>
        <button disabled={busy} onClick={() => run(onDeny)} className="ml-auto rounded-full px-3 py-1.5 font-medium text-[#55544f] hover:bg-white">Deny <kbd className="ml-1 text-[10px] text-[#9a9992]">Esc</kbd></button>
        <button disabled={busy} onClick={() => run(onApprove)} className="flex items-center gap-1.5 rounded-full bg-[#1a1a1a] px-3.5 py-1.5 font-semibold text-white hover:bg-black disabled:opacity-60">
          {busy && <span className="size-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Approve <kbd className="text-[10px] text-white/60">⌘↵</kbd>
        </button>
      </div>
    </div>
  );
}
