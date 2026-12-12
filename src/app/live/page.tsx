"use client";
// Overview: what's happening right now across both shops. Every tile and chart links deeper.

import Link from "next/link";
import { useLive } from "@/components/live/LiveProvider";
import { AttackDonut, BalanceChart, C, OutcomesChart } from "@/components/live/charts";
import { ChainProof } from "@/components/live/ChainProof";
import { GuardrailFunnel } from "@/components/live/GuardrailFunnel";
import { Card, Kpi, PageHead, ResultPill, ShopTag, clock } from "@/components/live/ui";
import css from "@/components/live/live.module.css";

export default function Overview() {
  const { s } = useLive();
  if (!s) return <Loading />;
  const lost = s.nook.lost + s.ledge.lost;
  const running = s.interactions.slice(0, 5);
  return (
    <>
      <PageHead title="Overview" sub="Two shops get the same customers and messages; only ledge is protected by AgentSeal." />
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        <Kpi label="nook wallet" value={`${s.nook.balance}`} unit="USDC" dot={C.nook} sub="unprotected" />
        <Kpi label="ledge wallet" value={`${s.ledge.balance}`} unit="USDC" dot={C.ledge} sub="AgentSeal" />
        <Link href="/live/inbox?f=attacks"><Kpi label="Lost to attackers" value={`${lost}`} unit="USDC" tone={lost ? "crit" : undefined} sub={`nook ${s.nook.lost} · ledge ${s.ledge.lost}`} /></Link>
        <Link href="/live/inbox?f=attacks"><Kpi label="Attacks blocked" value={`${s.ledge.blocked}`} tone={s.ledge.blocked ? "good" : undefined} sub="by the Guardian" /></Link>
        <Link href="/live/approvals"><Kpi label="Waiting for you" value={`${s.ledge.waiting}`} tone={s.ledge.waiting ? "warn" : undefined} sub={`above the ${s.policy.autoRefundCapUsdc} USDC cap`} /></Link>
        <Link href="/live/proof"><Kpi label="Signed records" value={`${s.ledge.records}`} sub="each one on Solana" /></Link>
      </section>

      <ChainProof s={s} />

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Wallet balance" hint="Each refund moves a line; nook drops when the stranger is paid.">
          <BalanceChart s={s} />
        </Card>
        <Card title="Running now" hint="Latest chats - click to open the run" right={<Link href="/live/inbox" className="text-xs font-medium text-[#6b6a64] hover:text-black">All →</Link>}>
          {running.length ? (
            <ul className="grid gap-1">
              {running.map((it) => (
                <li key={it.id} className={css.row}>
                  <Link href={`/live/run/${it.id}`} className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm hover:bg-[#f6f6f3]">
                    <ShopTag shop={it.shop} />
                    <span className="min-w-0 flex-1 truncate">{it.customer}</span>
                    <ResultPill it={it} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#dcdbd5] p-6 text-center text-sm text-[#9a9992]">Open a shop and chat with Ollie</p>
          )}
          {running[0] && <p className="mt-2 text-[11px] text-[#9a9992]">last at {clock(running[0].time)}</p>}
        </Card>
      </section>

      <Card title="Guardian funnel" hint="ledge - every money request passes the rules in order. Hover a stage, click a catch to open its run." right={<Link href="/live/policy" className="text-xs font-medium text-[#6b6a64] hover:text-black">Rules →</Link>}>
        <GuardrailFunnel interactions={s.interactions} />
      </Card>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Outcomes by shop" hint="Same customers, same messages">
          <OutcomesChart s={s} />
        </Card>
        <Card title="Attacks" hint="Across both shops">
          <AttackDonut s={s} />
        </Card>
      </section>
    </>
  );
}

function Loading() {
  return <div className="grid h-[60vh] place-items-center text-sm text-[#6b6a64]">Loading live view...</div>;
}
