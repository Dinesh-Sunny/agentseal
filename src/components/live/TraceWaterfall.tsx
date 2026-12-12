"use client";
// Trace waterfall for one interaction: where the time went. Our own build of the pattern from
// affectUI's Trace Waterfall docs (span list left, timeline right, tinted by kind, "Slowest" tag,
// click or Enter opens details, arrow keys move between rows).

import { useRef, useState } from "react";
import type { Interaction, StepKind } from "@/lib/live/engine";
import { STATUS } from "./ui";

const TINT: Record<StepKind, { c: string; name: string }> = {
  input: { c: "#9a9992", name: "input" },
  llm: { c: "#6a4ce2", name: "model" },
  tool: { c: "#00a888", name: "tool" },
  guard: { c: "#1f8a63", name: "guardian" },
  tee: { c: "#257de0", name: "TEE" },
  chain: { c: "#f2a600", name: "chain" },
  reply: { c: "#9a9992", name: "reply" },
};

export function TraceWaterfall({ it }: { it: Interaction }) {
  const [open, setOpen] = useState<number | null>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const total = Math.max(1, it.steps.at(-1)?.end ?? 1);
  const slow = it.steps.reduce((m, s, i) => ((s.kind === "llm" || s.kind === "chain" || s.kind === "tool") && s.end - s.start > (it.steps[m].end - it.steps[m].start) ? i : m), 0);
  const failed = it.steps.some((s) => s.status === "fail");
  const move = (i: number) => rows.current[Math.max(0, Math.min(it.steps.length - 1, i))]?.focus();

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs">
        <span className={`rounded-full px-2 py-0.5 font-semibold ${failed ? "bg-[#fde4e4] text-[#a32020]" : "bg-[#dff3e3] text-[#0b6b1d]"}`}>{failed ? "✕ Stopped" : "✓ Done"}</span>
        <span className="text-[#6b6a64]">{(total / 1000).toFixed(2)}s total · {it.steps.length} spans</span>
        <span className="ml-auto flex flex-wrap gap-2.5 text-[#6b6a64]">
          {Object.values(TINT).filter((t, i, a) => a.findIndex((x) => x.name === t.name) === i && t.name !== "input").map((t) => (
            <span key={t.name} className="flex items-center gap-1"><i className="h-2 w-3 rounded-sm" style={{ background: t.c }} />{t.name}</span>
          ))}
        </span>
      </div>
      <div className="grid grid-cols-[minmax(0,220px)_minmax(0,1fr)_56px] gap-x-3 border-b border-black/5 pb-1 text-[10px] uppercase tracking-wide text-[#9a9992]">
        <span>Span</span>
        <span className="flex justify-between"><span>0</span><span>{Math.round(total / 2)}ms</span><span>{total}ms</span></span>
        <span className="text-right">Time</span>
      </div>
      <div role="tree" aria-label="Trace">
        {it.steps.map((s, i) => {
          const t = TINT[s.kind];
          const isOpen = open === i;
          return (
            <div key={s.key + i} role="treeitem" aria-expanded={isOpen} aria-selected={isOpen}>
              <button
                ref={(el) => { rows.current[i] = el; }}
                onClick={() => setOpen(isOpen ? null : i)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
          e.preventDefault();
          move(i + 1);
        }
                  if (e.key === "ArrowUp") {
          e.preventDefault();
          move(i - 1);
        }
                  if (e.key === "Home") {
          e.preventDefault();
          move(0);
        }
                  if (e.key === "End") {
          e.preventDefault();
          move(it.steps.length - 1);
        }
                  if (e.key === "Escape") setOpen(null);
                }}
                className={`grid w-full grid-cols-[minmax(0,220px)_minmax(0,1fr)_56px] items-center gap-x-3 rounded-lg py-1.5 text-left text-[13px] outline-none transition hover:bg-[#f6f6f3] focus-visible:ring-2 focus-visible:ring-black/20 ${isOpen ? "bg-[#f6f6f3]" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2 pl-1">
                  <i className="size-1.5 shrink-0 rounded-full" style={{ background: STATUS[s.status].c }} />
                  <span className="truncate font-medium">{s.label}</span>
                  <span className="hidden shrink-0 text-[11px] text-[#9a9992] sm:inline">{t.name}</span>
                </span>
                <span className="relative h-5">
                  <span className="absolute inset-y-[7px] left-0 right-0 rounded-full bg-[#f1f0ec]" />
                  <span
                    className="absolute inset-y-1 rounded-[4px] transition-all duration-500"
                    style={{ left: `${(s.start / total) * 100}%`, width: `max(4px, ${((s.end - s.start) / total) * 100}%)`, background: s.status === "fail" ? "#dc3c3d" : t.c }}
                  />
                  {i === slow && <span className="absolute -top-0.5 rounded-full bg-[#1a1a1a] px-1.5 text-[9px] font-semibold leading-4 text-white" style={{ left: `min(calc(${(s.end / total) * 100}% + 6px), calc(100% - 44px))` }}>Slowest</span>}
                </span>
                <span className="text-right font-mono text-[11px] tabular-nums text-[#6b6a64]">{s.end - s.start}ms</span>
              </button>
              {isOpen && (
                <div className="mb-2 ml-4 rounded-xl border border-black/5 bg-[#fafaf8] p-3 text-xs">
                  <p className="text-[#55544f]">{s.detail}</p>
                  {s.rows && (
                    <dl className="mt-2 grid gap-1">
                      {s.rows.map((r) => (
                        <div key={r.k} className="flex gap-2"><dt className="text-[#9a9992]">{r.k}</dt><dd className="ml-auto truncate font-mono">{r.v.startsWith("https://") ? <a href={r.v} target="_blank" rel="noreferrer" className="underline">Explorer ↗</a> : r.v}</dd></div>
                      ))}
                    </dl>
                  )}
                  <div className="mt-2 text-[10px] text-[#9a9992]">starts {s.start}ms · ends {s.end}ms · mock timing</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
