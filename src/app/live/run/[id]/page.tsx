"use client";
// Run: one chat end to end. Timing (trace waterfall) on the left, step-by-step lifecycle on the right.

import Link from "next/link";
import { useParams } from "next/navigation";
import { ToolCallCard } from "@/components/aui/tool-call-card";
import { useLive } from "@/components/live/LiveProvider";
import { RunProof } from "@/components/live/ChainProof";
import { Lifecycle } from "@/components/live/Lifecycle";
import { TraceWaterfall } from "@/components/live/TraceWaterfall";
import { Card, PageHead, clock } from "@/components/live/ui";

export default function Run() {
  const { id } = useParams<{ id: string }>();
  const { s, act } = useLive();
  if (!s) return null;
  const idx = s.interactions.findIndex((x) => x.id === id);
  const it = s.interactions[idx];
  if (!it) return <PageHead title="Run not found" sub="It may have been reset." right={<Link href="/live/inbox" className="text-sm underline">Back to inbox</Link>} />;
  const prev = s.interactions[idx + 1], next = s.interactions[idx - 1];
  const tool = it.steps.find((x) => x.key === "agent");
  const toolName = tool?.detail.split(" ")[0];
  const decision = it.steps.find((x) => x.key === "decision" || x.key === "exec");

  return (
    <>
      <PageHead
        title={`${it.customer} on ${it.shop}`}
        sub={`${it.id} · ${clock(it.time)}${it.recordId ? ` · record ${it.recordId}` : " · no record"}`}
        right={
          <div className="flex gap-2 text-xs">
            <Link href="/live/inbox" className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm">← Inbox</Link>
            {prev && <Link href={`/live/run/${prev.id}`} className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm">Older</Link>}
            {next && <Link href={`/live/run/${next.id}`} className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm">Newer</Link>}
            {it.recordId && <Link href={`/live/proof?id=${it.recordId}`} className="rounded-full bg-[#1a1a1a] px-3 py-1.5 font-medium text-white">Verify record →</Link>}
          </div>
        }
      />
      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="grid min-w-0 content-start gap-5">
          <Card title="Where the time went" hint="Click a span for details · arrow keys move · Jev and model timings are real, the rest are estimates">
            <TraceWaterfall it={it} />
          </Card>
          <RunProof s={s} it={it} />
          {toolName && toolName !== "No" && (
            <Card title="What Ollie asked for" hint="The agent can only ask - it never holds the key on ledge">
              <ToolCallCard
                name={toolName}
                summary={tool?.detail.split("-").slice(1).join("-").trim()}
                status={decision?.status === "fail" && it.shop === "ledge" ? "error" : "success"}
                duration={tool ? tool.end - tool.start : undefined}
                args={Object.fromEntries((tool?.rows ?? []).filter((r) => r.tag).map((r) => [r.k, `${r.v} (${r.tag})`]))}
                result={{ decision: decision?.label, reason: decision?.detail }}
                error={decision?.status === "fail" && it.shop === "ledge" ? decision.detail : undefined}
                defaultOpen
              />
            </Card>
          )}
        </div>
        <aside className="xl:sticky xl:top-[70px] xl:h-[calc(100dvh-100px)]">
          <Lifecycle it={it} onApprove={(x) => act({ action: "approve", interactionId: x })} />
        </aside>
      </section>
    </>
  );
}
