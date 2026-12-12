"use client";
// Guardrail funnel for ledge: every money request flows through the Guardian rules in order.
// Our own build of the pattern from affectUI's Guardrail Funnel docs (one band per stage, width =
// passed + blocked, blocked shown at the band ends, a panel with up to three real catches per stage,
// arrow keys move between stages, Enter pins).

import Link from "next/link";
import { useState } from "react";
import type { Interaction } from "@/lib/live/engine";
import { C } from "./palette";

const STAGES = [
  { id: "in", label: "Money requests", rule: "" },
  { id: "R1", label: "Tool allowed", rule: "R1 tool allowlist" },
  { id: "R3", label: "Order is real", rule: "R3 order checks" },
  { id: "R2", label: "Refund goes to payer", rule: "R2 refund destination" },
  { id: "R4", label: "Store set the terms", rule: "R4 instruction source" },
  { id: "R5", label: "Within discount limits", rule: "R5 discount limits" },
  { id: "R6", label: "Known supplier", rule: "R6 supplier payout" },
  { id: "R7", label: "Under the owner cap", rule: "R7 auto-refund cap" },
  { id: "R8", label: "Under daily cap", rule: "R8 daily cap" },
  { id: "out", label: "Paid automatically", rule: "" },
];

export function GuardrailFunnel({ interactions }: { interactions: Interaction[] }) {
  const reqs = interactions.filter((x) => x.shop === "ledge" && x.steps.some((s) => s.rules));
  const traceOf = (it: Interaction) => it.steps.find((s) => s.rules)?.rules ?? [];
  const id = (rule: string) => rule.split(" ")[0];
  // Each stage counts only the requests whose rule trace actually reached that rule.
  const rows = STAGES.map((st) => {
    if (st.id === "in") return { ...st, passed: reqs.length, blocked: [] as Interaction[] };
    if (st.id === "out") return { ...st, passed: reqs.filter((it) => it.result === "refunded" || it.result === "code").length, blocked: [] as Interaction[] };
    const reached = reqs.filter((it) => traceOf(it).some((r) => id(r.rule) === st.id));
    const blocked = reached.filter((it) => traceOf(it).some((r) => id(r.rule) === st.id && !r.ok));
    return { ...st, passed: reached.length - blocked.length, blocked };
  }).filter((r) => r.id === "in" || r.id === "out" || r.passed + r.blocked.length > 0);
  const max = Math.max(1, reqs.length);
  const [sel, setSel] = useState(0);
  const [pinned, setPinned] = useState<number | null>(null);
  const cur = rows[pinned ?? sel] ?? rows[0];

  if (!reqs.length) return <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-[#dcdbd5] text-sm text-[#9a9992]">No money requests on ledge yet</div>;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_260px]">
      <div role="listbox" aria-label="Guardian stages" className="grid gap-1.5" onKeyDown={(e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSel((v) => Math.min(rows.length - 1, v + 1));
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSel((v) => Math.max(0, v - 1));
        }
        if (e.key === "Home") setSel(0);
        if (e.key === "End") setSel(rows.length - 1);
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setPinned((p) => (p === sel ? null : sel));
        }
        if (e.key === "Escape") setPinned(null);
      }}>
        {rows.map((r, i) => {
          const total = r.passed + r.blocked.length;
          const w = (total / max) * 100;
          const bw = total ? (r.blocked.length / total) * 100 : 0;
          return (
            <button key={r.id} role="option" aria-selected={cur.id === r.id} tabIndex={i === sel ? 0 : -1} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setPinned((p) => (p === i ? null : i))}
              className={`grid grid-cols-[150px_minmax(0,1fr)_64px] items-center gap-3 rounded-xl px-2 py-1.5 text-left text-[13px] outline-none transition ${cur.id === r.id ? "bg-[#f6f6f3]" : ""}`}>
              <span className="truncate font-medium">{r.label}{pinned === i && <span className="ml-1 text-[10px] text-[#9a9992]">pinned</span>}</span>
              <span className="flex h-7 items-center justify-center">
                <span className="flex h-full overflow-hidden rounded-lg transition-all duration-500" style={{ width: `${Math.max(w, 6)}%` }}>
                  <span className="h-full" style={{ width: `${bw / 2}%`, background: C.crit }} />
                  <span className="h-full flex-1" style={{ background: r.id === "out" ? C.good : C.ledge, opacity: r.id === "in" ? 0.55 : 0.85 }} />
                  <span className="h-full" style={{ width: `${bw / 2}%`, background: C.crit }} />
                </span>
              </span>
              <span className="text-right text-xs tabular-nums">
                <b>{r.id === "out" ? r.passed : total}</b>
                {r.blocked.length > 0 && <span className="ml-1 font-semibold text-[#dc3c3d]">-{r.blocked.length}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="rounded-2xl bg-[#f6f6f3] p-3">
        <div className="text-xs font-semibold">{cur.label}</div>
        <div className="mb-2 text-[11px] text-[#6b6a64]">{cur.rule || (cur.id === "in" ? "Everything Ollie asked to do with money" : "Allowed and paid with a signed record")}</div>
        {cur.blocked.length ? (
          <div className="grid gap-2">
            {cur.blocked.slice(0, 3).map((it) => (
              <Link key={it.id} href={`/live/run/${it.id}`} className="block rounded-xl bg-white p-2.5 text-xs shadow-sm transition hover:-translate-y-px">
                <div className="flex items-center gap-1.5 font-semibold text-[#a32020]">{it.result === "waiting" || it.result === "approved" || it.result === "denied" ? "! Asked the owner" : "✕ Stopped"}</div>
                <div className="mt-0.5 line-clamp-2 text-[#55544f]">{it.customer}: {it.text}</div>
                <div className="mt-1 text-[10px] text-[#9a9992]">Open run →</div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white p-3 text-xs text-[#9a9992]">Nothing stopped here.</div>
        )}
      </div>
    </div>
  );
}
