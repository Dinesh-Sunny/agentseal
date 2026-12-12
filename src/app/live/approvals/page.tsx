"use client";
// Approvals: what's waiting on Maya, answered here, and how long Ollie was blocked.

import Link from "next/link";
import { DecisionInbox } from "@/components/aui/decision-inbox";
import { ApprovalCard } from "@/components/live/ApprovalCard";
import { BlockedOnYou } from "@/components/live/BlockedOnYou";
import { useLive } from "@/components/live/LiveProvider";
import { Card, PageHead } from "@/components/live/ui";

export default function Approvals() {
  const { s, act } = useLive();
  if (!s) return null;
  const asks = s.interactions.filter((x) => x.shop === "ledge" && x.askedAt);
  const open = asks.filter((x) => x.result === "waiting");
  const approve = (id: string) => act({ action: "approve", interactionId: id });
  const deny = (id: string) => act({ action: "deny", interactionId: id });

  return (
    <>
      <PageHead title="Approvals" sub={`Refunds over ${s.policy.autoRefundCapUsdc} USDC wait for you. Your answer is signed and recorded like everything else.`} />
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-3">
          {asks.length ? (
            asks.map((it) => <ApprovalCard key={it.id} it={it} cap={s.policy.autoRefundCapUsdc} onApprove={() => approve(it.id)} onDeny={() => deny(it.id)} />)
          ) : (
            <Card>
              <p className="p-8 text-center text-sm text-[#9a9992]">
                Nothing to approve. Ask for the vase trio refund in the <a href="/shop/ledge" target="_blank" className="underline">ledge shop</a>.
              </p>
            </Card>
          )}
        </div>
        <Card title="Quick answers" hint="Answer from your phone in one tap">
          {open.length ? (
            <DecisionInbox
              decisions={open.map((it) => ({ id: it.id, title: `Refund ${it.amount} USDC to ${it.customer}`, detail: it.text, primary: "Approve", secondary: "Deny" }))}
              onDecide={(d, a) => (a === "primary" ? approve(d.id) : deny(d.id))}
            />
          ) : (
            <p className="rounded-2xl bg-[#f6f6f3] p-4 text-sm text-[#6b6a64]">You&apos;re all caught up.</p>
          )}
          <Link href="/live/policy" className="mt-3 block text-xs font-medium text-[#6b6a64] hover:text-black">Change when Ollie asks →</Link>
        </Card>
      </section>
      <Card title="Blocked on you" hint="Each lane is one shop's agent. Pink = waiting for your answer. Click a wait.">
        <BlockedOnYou interactions={s.interactions} onApprove={approve} />
      </Card>
    </>
  );
}
