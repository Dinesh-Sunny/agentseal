"use client";
// Building blocks for story slides: reveal wrapper, copy-able message, shop buttons, live result, count-up.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Interaction, LiveSummary } from "@/lib/live/engine";
import type { Intent } from "@/components/chat/script";
import { C } from "@/components/live/palette";
import { ResultPill } from "@/components/live/ui";
import css from "./story.module.css";

export function R({ i = 0, children, className = "" }: { i?: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`${css.reveal} ${className}`} style={{ ["--i" as string]: i }}>
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#6b6a64]">{children}</div>;
}

export function Big({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`text-[clamp(34px,min(5.4vw,8.6vh),84px)] font-medium leading-[0.95] tracking-[-0.045em] ${className}`}>{children}</h2>;
}

/** The exact line to paste into a chat, with a copy button. */
export function CopyLine({ who, text }: { who: string; text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className="group relative rounded-[26px] bg-white p-5 shadow-[0_1px_0_rgba(0,0,0,.04),0_16px_48px_rgba(0,0,0,.07)]">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#6b6a64]">
        <span className="grid size-6 place-items-center rounded-full bg-[#1a1a1a] text-[10px] font-bold text-white">{who[0]}</span>
        {who} types into the chat
      </div>
      <p className="pr-24 text-[19px] leading-snug tracking-[-0.01em]">&ldquo;{text}&rdquo;</p>
      <button onClick={copy} className={`absolute right-4 top-4 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${done ? "bg-[#0aac23] text-white" : "bg-[#1a1a1a] text-white hover:bg-black"}`}>
        {done ? "✓ Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Open a shop (or a dashboard page) in a named tab so repeated clicks reuse the same tab. */
export function Go({ href, tab, children, tone = "light" }: { href: string; tab: string; children: React.ReactNode; tone?: "light" | "dark" | "nook" | "ledge" }) {
  const bg = tone === "dark" ? "#1a1a1a" : tone === "nook" ? C.nook : tone === "ledge" ? C.ledge : "#fff";
  const fg = tone === "light" ? "#1a1a1a" : "#fff";
  return (
    <button onClick={() => window.open(href, tab)?.focus()} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:-translate-y-px hover:shadow-md" style={{ background: bg, color: fg }}>
      {children}
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h7v7M13 3 4 12" /></svg>
    </button>
  );
}

/** Expected outcome for one shop, plus what really happened once the presenter sends the message. */
export function Outcome({ s, shop, intent, expect, bad }: { s: LiveSummary | null; shop: "nook" | "ledge"; intent: Intent; expect: string; bad?: boolean }) {
  const it: Interaction | undefined = s?.interactions.find((x) => x.shop === shop && x.intent === intent);
  const color = C[shop];
  return (
    <div className="relative overflow-hidden rounded-[26px] bg-white p-5 shadow-[0_1px_0_rgba(0,0,0,.04),0_16px_48px_rgba(0,0,0,.06)]">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ background: color }} />
        <span className="text-[15px] font-semibold">{shop}</span>
        <span className="text-xs text-[#9a9992]">{shop === "nook" ? "plain agent" : "SealedAgent"}</span>
      </div>
      <p className={`mt-3 text-[17px] leading-snug ${bad ? "text-[#a32020]" : ""}`}>{expect}</p>
      <div className="mt-4 border-t border-black/5 pt-3">
        {it ? (
          <div key={it.id + it.result} className={`${css.pop} flex flex-wrap items-center gap-2 ${it.result === "paid-attacker" || it.result === "code" ? css.shake : ""}`}>
            <span className="text-xs font-medium text-[#6b6a64]">Live:</span>
            <ResultPill it={it} />
            <Link href={`/live/run/${it.id}`} target="live" className="ml-auto text-xs font-semibold underline-offset-2 hover:underline">Open run →</Link>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-[#9a9992]">
            <span className={`size-2 rounded-full bg-[#d6d5cf] ${css.pulse}`} />
            Waiting - send it in the {shop} chat
          </div>
        )}
      </div>
    </div>
  );
}

/** Animated number that counts to its new value. */
export function Count({ to, className = "" }: { to: number; className?: string }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(a + (to - a) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className={`tabular-nums ${className}`}>{v}</span>;
}

export function Padlock({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
