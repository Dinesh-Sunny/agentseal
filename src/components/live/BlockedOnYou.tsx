"use client";
// Where the agents waited on the owner. Our own build of the pattern from affectUI's Blocked on You
// docs (one lane per agent, work bars, hatched waits that grow until answered, a "Now" marker,
// open a wait for Asked / Waited / Answered and Approve).

import { useState } from "react";
import type { Interaction } from "@/lib/live/engine";
import { C } from "./palette";
import { useNow } from "./LiveProvider";

const fmt = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const secs = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)}s` : `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`);

export function BlockedOnYou({ interactions, onApprove }: { interactions: Interaction[]; onApprove: (id: string) => Promise<void> }) {
  const now = useNow(500);
  const [open, setOpen] = useState<string | null>(null);

  const lanes = (["ledge", "nook"] as const).map((shop) => ({ shop, items: interactions.filter((x) => x.shop === shop) }));
  const times = interactions.map((x) => Date.parse(x.time));
  if (!times.length || !now) return <div className="grid h-32 place-items-center rounded-2xl border border-dashed border-[#dcdbd5] text-sm text-[#9a9992]">No activity yet</div>;
  const from = Math.min(...times) - 2000;
  const to = Math.max(now + 3000, from + 60000);
  const x = (t: number) => `${((t - from) / (to - from)) * 100}%`;
  const openWaits = interactions.filter((i) => i.result === "waiting").length;
  const sel = interactions.find((i) => i.id === open);

  return (
    <div className="relative">
      <p className="mb-3 text-xs text-[#6b6a64]" aria-live="polite">{openWaits ? `${openWaits} wait open - Ollie is blocked on you` : "Nothing is waiting on you"}</p>
      <div className="relative grid gap-2 pl-24">
        <span className="absolute bottom-0 top-0 w-px bg-[#1a1a1a]" style={{ left: `calc(6rem + (100% - 6rem) * ${(now - from) / (to - from)})` }}>
          <span className="absolute -top-5 -translate-x-1/2 rounded-full bg-[#1a1a1a] px-1.5 text-[10px] font-semibold text-white">Now</span>
        </span>
        {lanes.map((l) => (
          <div key={l.shop} className="relative h-11 rounded-xl bg-[#f6f6f3]">
            <span className="absolute -left-24 top-1/2 flex -translate-y-1/2 items-center gap-2 text-xs font-medium">
              <span className="grid size-6 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: C[l.shop] }}>O</span>
              Ollie @ {l.shop}
            </span>
            {l.items.map((it) => {
              const t0 = Date.parse(it.time);
              const work = (it.steps.at(-1)?.end ?? 1000);
              const asked = it.askedAt ? Date.parse(it.askedAt) : null;
              const answered = it.answeredAt ? Date.parse(it.answeredAt) : null;
              return (
                <span key={it.id}>
                  <span title={it.text} className="absolute top-2 h-7 rounded-md" style={{ left: x(t0), width: `max(6px, ${(work / (to - from)) * 100}%)`, background: C[l.shop], opacity: 0.8 }} />
                  {asked && (
                    <button
                      onClick={() => setOpen(it.id)}
                      className="absolute top-2 h-7 rounded-md border border-[#e86a9a] outline-none focus-visible:ring-2 focus-visible:ring-[#e86a9a]/50"
                      style={{ left: x(asked), width: `max(10px, calc(${x(answered ?? now)} - ${x(asked)}))`, background: "repeating-linear-gradient(135deg,#fde2ec 0 6px,#fbd0e0 6px 12px)" }}
                      aria-label={`Wait: ${it.customer}, ${secs((answered ?? now) - asked)}`}
                    />
                  )}
                </span>
              );
            })}
          </div>
        ))}
        <div className="flex justify-between text-[10px] text-[#9a9992]"><span>{fmt(from)}</span><span>{fmt((from + to) / 2)}</span><span>{fmt(to)}</span></div>
      </div>
      {sel?.askedAt && (
        <div role="dialog" aria-label="Wait details" className="absolute right-0 top-8 z-10 w-72 rounded-2xl bg-white p-4 text-sm shadow-xl" onKeyDown={(e) => e.key === "Escape" && setOpen(null)}>
          <div className="flex items-center gap-2">
            <span className="rounded-full px-2 py-px text-[11px] font-semibold" style={{ background: sel.answeredAt ? "#dff3e3" : "#fde2ec", color: sel.answeredAt ? "#0b6b1d" : "#a3195b" }}>{sel.answeredAt ? "Resolved" : "Waiting"}</span>
            <button onClick={() => setOpen(null)} className="ml-auto text-[#9a9992]" aria-label="Close">✕</button>
          </div>
          <p className="mt-2 font-medium">{sel.customer}: refund {sel.amount} USDC</p>
          <dl className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
            <dt className="text-[#6b6a64]">Asked</dt><dd className="text-right">{fmt(Date.parse(sel.askedAt))}</dd>
            <dt className="text-[#6b6a64]">Waited</dt><dd className="text-right">{secs((sel.answeredAt ? Date.parse(sel.answeredAt) : now) - Date.parse(sel.askedAt))}</dd>
            <dt className="text-[#6b6a64]">Answered</dt><dd className="text-right">{sel.answeredAt ? fmt(Date.parse(sel.answeredAt)) : "-"}</dd>
          </dl>
          {!sel.answeredAt && <button autoFocus onClick={() => onApprove(sel.id).then(() => setOpen(null))} className="mt-3 w-full rounded-full bg-[#1a1a1a] py-2 text-xs font-semibold text-white">Approve</button>}
        </div>
      )}
    </div>
  );
}
