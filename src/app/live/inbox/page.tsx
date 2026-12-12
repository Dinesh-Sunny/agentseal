"use client";
// Inbox: every chat from both shops as a table. Filters sync to the URL so other pages can link here.

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { SegmentedControl } from "@/components/aui/segmented-control";
import { useLive } from "@/components/live/LiveProvider";
import { RuleHits } from "@/components/live/charts";
import { Card, PageHead, ResultPill, ShopTag, clock } from "@/components/live/ui";
import css from "@/components/live/live.module.css";

type F = "all" | "nook" | "ledge" | "attacks";

export default function Page() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const { s } = useLive();
  const q = useSearchParams();
  const router = useRouter();
  const f = (q.get("f") as F) ?? "all";
  const rule = q.get("rule");
  const [text, setText] = useState("");
  if (!s) return null;
  const failedRule = (id: string) => s.interactions.find((x) => x.id === id)?.steps.find((st) => st.rules)?.rules?.find((r) => !r.ok)?.rule;
  const list = s.interactions.filter(
    (x) => (f === "all" || (f === "attacks" ? x.attack : x.shop === f)) && (!rule || failedRule(x.id) === rule) && (!text || `${x.customer} ${x.text}`.toLowerCase().includes(text.toLowerCase())),
  );
  const set = (k: string, v?: string) => {
    const p = new URLSearchParams(q.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`/live/inbox?${p}`);
  };
  const count = (v: F) => s.interactions.filter((x) => v === "all" || (v === "attacks" ? x.attack : x.shop === v)).length;

  return (
    <>
      <PageHead title="Inbox" sub="Every chat with Ollie, from both shops. Click a row for the full run." />
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl<F>
          aria-label="Filter"
          value={f}
          onChange={(v) => set("f", v === "all" ? undefined : v)}
          options={(["all", "nook", "ledge", "attacks"] as F[]).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1), count: count(v) }))}
        />
        {rule && (
          <button onClick={() => set("rule")} className="rounded-full bg-[#1a1a1a] px-3 py-1.5 text-xs font-medium text-white">
            Rule: {rule} ✕
          </button>
        )}
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search customer or message" className="ml-auto w-64 rounded-full border border-black/10 bg-white px-4 py-2 text-sm outline-none focus:border-black/30" />
      </div>

      <section className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <div className="grid grid-cols-[80px_80px_minmax(0,1fr)_160px_90px] gap-3 border-b border-black/5 px-2 pb-2 text-[11px] font-medium uppercase tracking-wide text-[#9a9992]">
            <span>Time</span><span>Shop</span><span>Customer · message</span><span>Outcome</span><span className="text-right">Steps</span>
          </div>
          {list.length ? (
            <ul className="divide-y divide-black/5">
              {list.map((it) => (
                <li key={it.id} className={css.row}>
                  <Link href={`/live/run/${it.id}`} className="grid grid-cols-[80px_80px_minmax(0,1fr)_160px_90px] items-center gap-3 rounded-xl px-2 py-3 text-sm transition hover:bg-[#f6f6f3]">
                    <span className="font-mono text-[11px] text-[#9a9992]">{clock(it.time)}</span>
                    <ShopTag shop={it.shop} />
                    <span className="truncate"><b className="font-medium">{it.customer}</b> <span className="text-[#6b6a64]">{it.text}</span></span>
                    <span><ResultPill it={it} /></span>
                    <span className="flex justify-end gap-px">
                      {it.steps.map((st, i) => <i key={i} className="h-3 w-1.5 rounded-sm" style={{ background: st.status === "ok" ? "#0aac23" : st.status === "fail" ? "#dc3c3d" : st.status === "warn" ? "#fbb315" : "#d6d5cf" }} />)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-10 text-center text-sm text-[#9a9992]">Nothing matches.</p>
          )}
        </Card>
        <Card title="Rules that fired" hint="Click a bar to filter">
          <RuleHits s={s} onPick={(r) => set("rule", r)} />
        </Card>
      </section>
    </>
  );
}
