"use client";

// The checker view for one record. Used in the right panel and on /verify.

import type { Check, DecisionRecord } from "@/lib/types";

export function Checks({ record, checks }: { record: DecisionRecord; checks: Check[] }) {
  const all = checks.every((c) => c.ok);
  const f = record.forensics;
  return (
    <div className="space-y-4">
      <div className={`rounded-lg px-3 py-2 text-sm font-medium ${all ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}>
        {all ? "All checks pass" : "Some checks fail"} · record {record.id} · {record.decision.answer.toUpperCase()}
      </div>
      <ul className="space-y-2">
        {checks.map((c) => (
          <li key={c.label} className="flex gap-2 text-sm">
            <span className={c.ok ? "text-emerald-600" : "text-rose-600"}>{c.ok ? "✓" : "✗"}</span>
            <div>
              <div>{c.label}</div>
              <div className="font-mono text-[11px] text-neutral-500 break-all">{c.detail}</div>
            </div>
          </li>
        ))}
      </ul>
      <div>
        <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">7 forensics answers</div>
        <dl className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1 text-xs">
          <dt className="text-neutral-500">Goal</dt><dd>{f.goal}</dd>
          <dt className="text-neutral-500">Model</dt><dd>{f.model}</dd>
          <dt className="text-neutral-500">Scope</dt><dd>{f.scope}</dd>
          <dt className="text-neutral-500">Identity</dt><dd className="font-mono break-all">{f.identity}</dd>
          <dt className="text-neutral-500">Auto-approved</dt><dd>{f.autoApproved ? "yes" : "no"}</dd>
          <dt className="text-neutral-500">Context hash</dt><dd className="font-mono break-all">{f.contextHash.slice(0, 24)}...</dd>
          <dt className="text-neutral-500">What ran</dt><dd>{f.whatRan}</dd>
        </dl>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400">Where each value came from</div>
        <ul className="space-y-1 text-xs">
          {Object.entries(record.args).map(([k, v]) => (
            <li key={k} className="flex gap-2">
              <span className="w-16 text-neutral-500">{k}</span>
              <span className="font-mono break-all">{String(v.value).slice(0, 24)}</span>
              <span className={`ml-auto rounded px-1.5 ${v.source === "record" || v.source === "user" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{v.source}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
