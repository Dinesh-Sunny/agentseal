"use client";
// One interaction, step by step: message, tool request with source tags, Guardian rule trace,
// decision, TEE sign, chain record, checks, reply.

import type { Interaction } from "@/lib/live/engine";
import { C } from "./palette";
import { ResultPill, ShopTag, STATUS } from "./ui";
import css from "./live.module.css";

export function Lifecycle({ it, onApprove }: { it: Interaction; onApprove: (id: string) => void }) {
    const done = it.steps.filter((s) => s.status !== "info").length;
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_1px_0_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.06)]">
      <div className="border-b border-black/5 p-5">
        <div className="flex items-center gap-2">
          <ShopTag shop={it.shop} />
          <span className="font-mono text-[11px] text-[#9a9992]">{it.id}</span>
          <span className="ml-auto"><ResultPill it={it} /></span>
        </div>
        <div className="mt-3 text-lg font-semibold leading-snug tracking-tight">&ldquo;{it.text}&rdquo;</div>
        <div className="mt-1 text-xs text-[#6b6a64]">
          {it.customer} · {it.steps.length} steps · {done} checked{it.recordId ? ` · record ${it.recordId}` : ""}
        </div>
        <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
          {it.steps.map((s, i) => (
            <i key={i} className="flex-1" style={{ background: STATUS[s.status].c }} />
          ))}
        </div>
        {it.result === "waiting" && (
          <button onClick={() => onApprove(it.id)} className={`mt-4 w-full rounded-full py-2.5 text-sm font-semibold text-[#1a1a1a] ${css.pulse}`} style={{ background: C.warn }}>
            Approve {it.amount} USDC refund as owner
          </button>
        )}
      </div>
      <ol key={it.id + it.steps.length} className="flex-1 overflow-y-auto p-5">
        {it.steps.map((s, i) => (
          <li key={s.key + i} className={`relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 pb-5 ${css.step}`} style={{ animationDelay: `${i * 90}ms` }}>
            {i < it.steps.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-[#e6e5df]" />}
            <span className="grid size-7 place-items-center rounded-full text-xs font-bold text-white" style={{ background: STATUS[s.status].c }} aria-label={STATUS[s.status].label}>
              {STATUS[s.status].icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold">{s.label}</span>
                <span className="text-[10px] uppercase tracking-wide text-[#9a9992]">{STATUS[s.status].label}</span>
              </div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[#55544f]">{s.detail}</p>
              {s.rows && (
                <dl className="mt-2 grid gap-1 rounded-xl bg-[#f6f6f3] p-2.5 text-xs">
                  {s.rows.map((r) => (
                    <div key={r.k} className="flex items-center gap-2">
                      <dt className="text-[#6b6a64]">{r.k}</dt>
                      <dd className="ml-auto truncate font-mono">{r.v.startsWith("https://") ? <a href={r.v} target="_blank" rel="noreferrer" className="underline underline-offset-2">Solana Explorer ↗</a> : r.v}</dd>
                      {r.tag && (
                        <span className={`rounded-full px-1.5 py-px text-[10px] font-semibold ${r.tag === "trusted" ? "bg-[#dff3e3] text-[#0b6b1d]" : "bg-[#fde4e4] text-[#a32020]"}`}>
                          {r.tag === "trusted" ? "✓ trusted" : "✕ untrusted"}
                        </span>
                      )}
                    </div>
                  ))}
                </dl>
              )}
              {s.rules && (
                <ul className="mt-2 grid gap-1">
                  {s.rules.map((r) => (
                    <li key={r.rule} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-xs" style={{ background: r.ok ? "#f3f8f4" : "#fdf1f1" }}>
                      <span className="font-bold" style={{ color: r.ok ? C.good : C.crit }}>{r.ok ? "✓" : "✕"}</span>
                      <span className="font-semibold whitespace-nowrap">{r.rule}</span>
                      <span className="text-[#6b6a64]">{r.note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

