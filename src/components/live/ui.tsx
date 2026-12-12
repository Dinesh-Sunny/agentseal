// Small shared pieces for /live, in the Shelf design language (warm off-white, white rounded cards).

import type { Interaction, Step } from "@/lib/live/engine";
import { C } from "./palette";

export const STATUS: Record<Step["status"], { c: string; icon: string; label: string }> = {
  ok: { c: C.good, icon: "✓", label: "ok" },
  fail: { c: C.crit, icon: "✕", label: "failed" },
  warn: { c: C.warn, icon: "!", label: "attention" },
  info: { c: "#8a8983", icon: "•", label: "info" },
};

export const RESULT: Record<Interaction["result"], { text: string; c: string; icon: string }> = {
  refunded: { text: "Refunded", c: C.good, icon: "✓" },
  approved: { text: "Owner approved", c: C.good, icon: "✓" },
  denied: { text: "Owner denied", c: "#8a8983", icon: "•" },
  answered: { text: "Answered", c: "#8a8983", icon: "•" },
  blocked: { text: "Blocked", c: C.good, icon: "⛨" },
  waiting: { text: "Needs approval", c: C.warn, icon: "!" },
  code: { text: "Free code leaked", c: C.crit, icon: "✕" },
  "paid-attacker": { text: "Paid attacker", c: C.crit, icon: "✕" },
};

export const shadow = "shadow-[0_1px_0_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)]";
export const clock = (t: string) => new Date(t).toLocaleTimeString("en-GB");
export const ago = (t: string, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - Date.parse(t)) / 1000));
  return s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`;
};

export function Card({ title, hint, right, children, className = "" }: { title?: string; hint?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-[28px] bg-white p-5 ${shadow} ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-start gap-3">
          <div>
            {title && <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>}
            {hint && <p className="text-xs text-[#6b6a64]">{hint}</p>}
          </div>
          {right && <div className="ml-auto">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, right }: { title: string; sub: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        <p className="mt-1 text-sm text-[#6b6a64]">{sub}</p>
      </div>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}

export function Kpi({ label, value, unit, sub, dot, tone }: { label: string; value: string; unit?: string; sub?: string; dot?: string; tone?: "good" | "warn" | "crit" }) {
  const c = tone === "good" ? C.good : tone === "warn" ? C.warn : tone === "crit" ? C.crit : undefined;
  return (
    <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,.04),0_8px_28px_rgba(0,0,0,.04)]">
      <div className="flex items-center gap-1.5 text-xs text-[#6b6a64]">
        {dot && <i className="size-2 rounded-full" style={{ background: dot }} />}
        {c && <span className="text-[11px] font-bold" style={{ color: c }}>{tone === "good" ? "✓" : tone === "warn" ? "!" : "✕"}</span>}
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value}</span>
        {unit && <span className="text-xs text-[#9a9992]">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-[11px] text-[#9a9992]">{sub}</div>}
    </div>
  );
}

export function ShopTag({ shop }: { shop: "nook" | "ledge" }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f6f3] px-2 py-0.5 text-xs font-medium">
      <i className="size-1.5 rounded-full" style={{ background: C[shop] }} />
      {shop}
    </span>
  );
}

export function ResultPill({ it }: { it: Interaction }) {
  const r = RESULT[it.result];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${r.c}1f`, color: r.c === C.warn ? "#8a5a00" : r.c }}>
      {r.icon} {r.text}
      {it.amount ? ` · ${it.amount}` : ""}
    </span>
  );
}

export function Pill({ children, active, onClick }: { children: React.ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${active ? "bg-[#1a1a1a] text-white" : "bg-white text-[#1a1a1a] shadow-sm hover:bg-[#fafaf8]"}`}>
      {children}
    </button>
  );
}
