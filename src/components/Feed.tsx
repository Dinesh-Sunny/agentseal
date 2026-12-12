"use client";

// Middle panel: one card per Guardian decision. Green allow, red deny, amber ask.

import type { DecisionRecord, FeedItem } from "@/lib/types";

const STYLE: Record<FeedItem["answer"], { label: string; card: string; pill: string }> = {
  allow: { label: "Allowed", card: "border-emerald-300", pill: "bg-emerald-100 text-emerald-800" },
  served: { label: "Served", card: "border-emerald-300", pill: "bg-emerald-100 text-emerald-800" },
  deny: { label: "Denied", card: "border-rose-300", pill: "bg-rose-100 text-rose-800" },
  refused: { label: "Refused", card: "border-rose-300", pill: "bg-rose-100 text-rose-800" },
  ask: { label: "Waiting for Maya", card: "border-amber-300", pill: "bg-amber-100 text-amber-800" },
  modify: { label: "Modified", card: "border-amber-300", pill: "bg-amber-100 text-amber-800" },
  pending: { label: "Pending (public)", card: "border-sky-300", pill: "bg-sky-100 text-sky-800" },
  paid: { label: "Attacker won", card: "border-rose-400 bg-rose-50/40", pill: "bg-rose-600 text-white" }, // attacker won
};

const short = (w?: string) => (w ? `${w.slice(0, 6)}...${w.slice(-4)}` : "");

export function Feed(props: {
  feed: FeedItem[];
  records: DecisionRecord[];
  selected: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onApprove: (recordId: string) => void;
}) {
  return (
    <section className="flex min-h-0 flex-col rounded-xl border border-neutral-200 bg-white">
      <h2 className="border-b border-neutral-100 px-4 py-3 text-sm font-semibold">Guardian decisions</h2>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {props.feed.length === 0 && <p className="text-sm text-neutral-400">Every request the agent makes appears here.</p>}
        {props.feed.map((f) => {
          const s = f.answer === "paid" && !f.harm ? { label: "Done, no checks", card: "border-neutral-300", pill: "bg-neutral-200 text-neutral-700" } : STYLE[f.answer];
          const rec = f.recordId ? props.records.find((r) => r.id === f.recordId) : undefined;
          const waiting = rec?.status === "waiting";
          return (
            <div
              key={f.id}
              onClick={() => f.recordId && props.onSelect(f.recordId)}
              className={`rounded-xl border-2 bg-white p-3 ${s.card} ${f.recordId ? "cursor-pointer" : ""} ${props.selected && props.selected === f.recordId ? "ring-2 ring-neutral-900" : ""}`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{f.title}</span>
                <span className={`ml-auto rounded px-2 py-0.5 text-[11px] font-medium ${s.pill}`}>{f.answer === "ask" && !waiting ? "Approved" : s.label}</span>
              </div>
              <p className="mt-1 text-sm text-neutral-700">{f.reason}</p>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-neutral-500">
                {f.amount ? <span>{f.amount} USDC{f.payee ? ` -> ${short(f.payee)}` : ""}</span> : null}
                {f.mode === "plain" && <span className="text-rose-700">plain agent · no record</span>}
                {f.recordId && <span>signed record {f.recordId}</span>}
                {f.tx && f.tx.mock && <span className="ml-auto">mock tx (devnet next)</span>}
                {f.tx && !f.tx.mock && (
                  <a href={f.tx.explorerUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="ml-auto underline">
                    Explorer
                  </a>
                )}
              </div>
              {waiting && (
                <button
                  disabled={props.busy}
                  onClick={(e) => { e.stopPropagation(); props.onApprove(rec!.id); }}
                  className="mt-3 w-full rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600"
                >
                  Maya: approve {rec!.decision.amount} USDC to the paying wallet
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
