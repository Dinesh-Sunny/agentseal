"use client";

// Right panel: proof for the selected record, the public policy, and the Agent Passport.

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { Snapshot } from "@/lib/engine/state";
import type { Check, DecisionRecord, PassportResult } from "@/lib/types";
import { Checks } from "./Checks";

export function Proof({ recordId, snap }: { recordId: string | null; snap: Snapshot }) {
  const [v, setV] = useState<{ record: DecisionRecord; checks: Check[] } | null>(null);
  const [passports, setPassports] = useState<PassportResult[]>([]);

  useEffect(() => {
    if (!recordId) return;
    api.verify(recordId).then((r) => setV(r.ok && r.record && r.checks ? { record: r.record, checks: r.checks } : null));
  }, [recordId, snap.records.length]);

  async function checkPassports() {
    const [a, b] = await Promise.all([api.passport("ollie"), api.passport("plain-ollie")]);
    setPassports([a.passport, b.passport]);
  }

  const p = snap.policyState.pending;
  return (
    <section className="flex min-h-0 flex-col rounded-xl border border-neutral-200 bg-white">
      <h2 className="border-b border-neutral-100 px-4 py-3 text-sm font-semibold">Proof · anyone can check</h2>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {recordId && v ? (
          <>
            <Checks record={v.record} checks={v.checks} />
            <a href={`/verify?id=${v.record.id}`} target="_blank" rel="noreferrer" className="inline-block text-xs underline">
              Open the public checker for {v.record.id}
            </a>
          </>
        ) : (
          <p className="text-sm text-neutral-400">Click a signed card to see its proof.</p>
        )}

        <div className="rounded-lg border border-neutral-200 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Public policy</div>
          <div className="mt-1 font-mono text-[11px] break-all">live {snap.policyState.liveHash.slice(0, 24)}...</div>
          <div className="mt-1 text-xs text-neutral-600">Auto-refund cap {snap.policy.autoRefundCapUsdc} USDC · discounts max {snap.policy.discountMaxPct}%, {snap.policy.discountMaxUses} use</div>
          {p && (
            <div className="mt-2 rounded bg-sky-50 px-2 py-1.5 text-xs text-sky-900">
              Pending: {p.field} {p.from} {"->"} {p.to} · goes live {p.goLive.slice(11, 16)} UTC · visible to everyone
            </div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 p-3">
          <div className="flex items-center">
            <div className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Agent Passport (what LabelHop checks)</div>
            <button onClick={checkPassports} className="ml-auto rounded border border-neutral-200 px-2 py-0.5 text-xs hover:bg-neutral-50">Check</button>
          </div>
          {passports.map((x) => (
            <div key={x.agent} className="mt-2 text-xs">
              <span className={`mr-2 rounded px-1.5 py-0.5 font-medium ${x.served ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{x.served ? "200 served" : "403 refused"}</span>
              <span className="font-medium">{x.agent}</span>
              <div className="mt-0.5 text-neutral-500">{x.reason} {x.served ? `· ${x.records} records, ${x.denials} denials` : ""}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
