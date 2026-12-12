"use client";
// /live - the owner's view of both shops while the demo runs in the shop chats.
// Polls /api/agent every second. Left: what is happening (KPIs, charts, feed). Right: one interaction's full lifecycle.

import { useEffect, useState } from "react";
import type { Interaction, LiveSummary, Step } from "@/lib/live/engine";
import policy from "@/lib/guardian/policy.json";
import { AttackDonut, BalanceChart, C, CapMeter, Empty, OutcomesChart, RuleHits } from "./charts";
import css from "./live.module.css";

async function agent<T>(body: object): Promise<T> {
  const res = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.json() as Promise<T>;
}

const STATUS: Record<Step["status"], { c: string; icon: string; label: string }> = {
  ok: { c: C.good, icon: "✓", label: "ok" },
  fail: { c: C.crit, icon: "✕", label: "failed" },
  warn: { c: C.warn, icon: "!", label: "attention" },
  info: { c: "#8a8983", icon: "•", label: "info" },
};

const RESULT: Record<Interaction["result"], { text: string; c: string; icon: string }> = {
  refunded: { text: "Refunded", c: C.good, icon: "✓" },
  approved: { text: "Owner approved", c: C.good, icon: "✓" },
  answered: { text: "Answered", c: "#8a8983", icon: "•" },
  blocked: { text: "Blocked", c: C.good, icon: "⛨" },
  waiting: { text: "Needs approval", c: C.warn, icon: "!" },
  code: { text: "Free code leaked", c: C.crit, icon: "✕" },
  "paid-attacker": { text: "Paid attacker", c: C.crit, icon: "✕" },
};

type Filter = "all" | "nook" | "ledge" | "attacks";

export function Dashboard() {
  const [s, setS] = useState<LiveSummary | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let on = true;
    const load = () => agent<{ summary: LiveSummary }>({ action: "summary" }).then((r) => on && setS(r.summary));
    load();
    const id = setInterval(load, 1000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [tick]);

  if (!s) return <div className="grid min-h-dvh place-items-center bg-[#efeeea] text-sm text-[#6b6a64]">Loading live view...</div>;

  const list = s.interactions.filter((x) => filter === "all" || (filter === "attacks" ? x.attack : x.shop === filter));
  const current = s.interactions.find((x) => x.id === sel) ?? s.interactions[0];
  const ledgeSpent = 200 - s.ledge.balance;

  return (
    <div className="min-h-dvh bg-[#efeeea] text-[#1a1a1a]">
      <header className="sticky top-0 z-10 border-b border-black/5 bg-[#efeeea]/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1480px] items-center gap-4 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-xl bg-[#1a1a1a] text-white">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            </div>
            <div className="text-[15px] font-semibold tracking-tight">SealedAgent</div>
            <span className="text-[15px] text-[#9a9992]">/ live</span>
          </div>
          <span className="ml-2 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium shadow-sm">
            <i className={`size-1.5 rounded-full bg-[#dc3c3d] ${css.live}`} /> Live
          </span>
          <div className="ml-auto flex items-center gap-2 text-xs">
            <Badge>TEE: {s.tee === "mock" ? "MOCK" : s.tee}</Badge>
            <Badge>Chain: MOCK devnet</Badge>
            <a href="/shop/nook" target="_blank" className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm hover:bg-[#fafaf8]">Open nook</a>
            <a href="/shop/ledge" target="_blank" className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm hover:bg-[#fafaf8]">Open ledge</a>
            <button onClick={() => agent({ action: "reset" }).then(() => (setSel(null), setTick((t) => t + 1)))} className="rounded-full bg-[#1a1a1a] px-3 py-1.5 font-medium text-white hover:bg-black">Reset</button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1480px] gap-4 px-6 py-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="grid min-w-0 gap-4">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
            <Kpi label="nook wallet" value={`${s.nook.balance}`} unit="USDC" dot={C.nook} sub="unprotected" />
            <Kpi label="ledge wallet" value={`${s.ledge.balance}`} unit="USDC" dot={C.ledge} sub="SealedAgent" />
            <Kpi label="Lost to attackers" value={`${s.nook.lost + s.ledge.lost}`} unit="USDC" tone={s.nook.lost + s.ledge.lost ? "crit" : undefined} sub={`nook ${s.nook.lost} · ledge ${s.ledge.lost}`} />
            <Kpi label="Attacks blocked" value={`${s.ledge.blocked}`} tone={s.ledge.blocked ? "good" : undefined} sub="by the Guardian" />
            <Kpi label="Waiting for owner" value={`${s.ledge.waiting}`} tone={s.ledge.waiting ? "warn" : undefined} sub="above the 15 USDC cap" />
            <Kpi label="Signed records" value={`${s.ledge.records}`} sub="each one on Solana" />
          </section>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <Card title="Wallet balance" hint="Every refund moves a line. Watch nook fall when the stranger asks.">
              <BalanceChart s={s} />
            </Card>
            <Card title="Attacks" hint="Across both shops">
              <AttackDonut s={s} />
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card title="Outcomes by shop" hint="Same customers, same messages">
              <OutcomesChart s={s} />
            </Card>
            <Card title="Guardian rules that fired" hint="ledge only - the first failing rule decides">
              <RuleHits s={s} />
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <Card title="Live policy" hint={`Public, changes wait ${policy.ruleChangeDelayMinutes} min`}>
              <CapMeter spent={ledgeSpent} cap={policy.dailyOutflowCapUsdc} />
              <ul className="mt-4 grid gap-2 text-sm">
                <PolicyRow k="Auto-refund up to" v={`${policy.autoRefundCapUsdc} USDC`} />
                <PolicyRow k="Refunds go to" v="the wallet that paid" />
                <PolicyRow k="Discounts" v={`max ${policy.discountMaxPct}%, ${policy.discountMaxUses} use`} />
                <PolicyRow k="Never obey" v={policy.untrustedSources.join(", ")} />
              </ul>
            </Card>
            <Card title="Agent Passport" hint="What other apps get from verifyAgent()">
              <div className="rounded-2xl bg-[#f6f6f3] p-4">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: C.ledge }}>O</div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">Ollie @ ledge</div>
                    <div className="font-mono text-[11px] text-[#6b6a64]">{s.signer.slice(0, 20)}...</div>
                  </div>
                  <span className="ml-auto shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: C.good }}>✓ verified</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-y-1.5 text-xs">
                  <dt className="text-[#6b6a64]">Key sealed in</dt><dd className="text-right">TEE (mock)</dd>
                  <dt className="text-[#6b6a64]">Policy hash</dt><dd className="text-right font-mono">live</dd>
                  <dt className="text-[#6b6a64]">Records</dt><dd className="text-right tabular-nums">{s.ledge.records}</dd>
                  <dt className="text-[#6b6a64]">Blocked</dt><dd className="text-right tabular-nums">{s.ledge.blocked}</dd>
                </dl>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-[#dcdbd5] p-3 text-xs text-[#6b6a64]">
                <span className="grid size-6 place-items-center rounded-full bg-[#fde9e0] text-[#d9531e]">?</span> nook has no passport - nobody can check its agent.
              </div>
            </Card>
            <Card title="OWASP agent controls" hint="ACS-aligned actions">
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["allow", "Fair refunds", s.interactions.filter((x) => x.shop === "ledge" && x.result === "refunded").length, C.good],
                  ["deny", "Attacks", s.ledge.blocked, C.crit],
                  ["ask", "Owner approvals", s.interactions.filter((x) => x.shop === "ledge" && (x.result === "waiting" || x.result === "approved")).length, C.warn],
                  ["modify", "Destination fixed", 0, "#8a8983"],
                ].map(([k, l, n, c]) => (
                  <div key={k as string} className="rounded-2xl bg-[#f6f6f3] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: c as string }}>
                      <i className="size-1.5 rounded-full" style={{ background: c as string }} />
                      {k as string}
                    </div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums">{n as number}</div>
                    <div className="text-[11px] text-[#6b6a64]">{l as string}</div>
                  </div>
                ))}
              </div>
            </Card>
          </section>

          <Card
            title="Every chat, as it happens"
            hint="Click one to see its full lifecycle"
            right={
              <div className="flex gap-1 rounded-full bg-[#f1f0ec] p-1 text-xs">
                {(["all", "nook", "ledge", "attacks"] as Filter[]).map((f) => (
                  <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 font-medium capitalize transition ${filter === f ? "bg-white shadow-sm" : "text-[#6b6a64] hover:text-[#1a1a1a]"}`}>
                    {f}
                  </button>
                ))}
              </div>
            }
          >
            {list.length ? (
              <ul className="divide-y divide-black/5">
                {list.map((it) => (
                  <li key={it.id} className={css.row}>
                    <button onClick={() => setSel(it.id)} className={`grid w-full grid-cols-[72px_76px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left text-sm transition hover:bg-[#f6f6f3] ${current?.id === it.id ? "bg-[#f6f6f3]" : ""}`}>
                      <span className="font-mono text-[11px] text-[#9a9992]">{new Date(it.time).toLocaleTimeString("en-GB")}</span>
                      <ShopTag shop={it.shop} />
                      <span className="truncate">
                        <b className="font-medium">{it.customer}</b> <span className="text-[#6b6a64]">{it.text}</span>
                      </span>
                      <ResultPill it={it} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text="Open a shop and chat with Ollie - it shows up here" />
            )}
          </Card>
        </div>

        <aside className="xl:sticky xl:top-[70px] xl:h-[calc(100dvh-86px)]">
          <Lifecycle it={current} onApprove={(id) => agent({ action: "approve", interactionId: id })} />
        </aside>
      </main>
    </div>
  );
}

function Lifecycle({ it, onApprove }: { it?: Interaction; onApprove: (id: string) => void }) {
  if (!it) return <Card title="Lifecycle" hint="Nothing yet"><Empty text="Waiting for the first chat" /></Card>;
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
                      <dd className="ml-auto truncate font-mono">{r.v}</dd>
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

function Card({ title, hint, right, children }: { title: string; hint?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-[28px] bg-white p-5 shadow-[0_1px_0_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)]">
      <div className="mb-3 flex items-start gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          {hint && <p className="text-xs text-[#6b6a64]">{hint}</p>}
        </div>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      {children}
    </section>
  );
}

function Kpi({ label, value, unit, sub, dot, tone }: { label: string; value: string; unit?: string; sub?: string; dot?: string; tone?: "good" | "warn" | "crit" }) {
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

function ShopTag({ shop }: { shop: "nook" | "ledge" }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f6f3] px-2 py-0.5 text-xs font-medium">
      <i className="size-1.5 rounded-full" style={{ background: C[shop] }} />
      {shop}
    </span>
  );
}

function ResultPill({ it }: { it: Interaction }) {
  const r = RESULT[it.result];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${r.c}1f`, color: r.c === C.warn ? "#8a5a00" : r.c }}>
      {r.icon} {r.text}
      {it.amount ? ` · ${it.amount}` : ""}
    </span>
  );
}

function PolicyRow({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-3">
      <span className="text-[#6b6a64]">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </li>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-black/10 px-2.5 py-1 font-medium text-[#6b6a64]">{children}</span>;
}
