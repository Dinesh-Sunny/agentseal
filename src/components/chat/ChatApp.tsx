"use client";

// Full-screen Ollie chat in the Shelf design language: warm off-white ground, white rounded
// cards, tight large type, pill controls, one accent per shop. UI only - replies are scripted.

import { useEffect, useRef, useState } from "react";
import s from "./chat.module.css";
import { SHOPS, type BotTurn, type Outcome, type ShopId } from "./script";
import { OrderCardView, OutcomeChip, Padlock, ProofDrawer } from "./parts";
import { ThinkingLoader } from "@/components/aui/thinking-loader";
import { ToolCallCard } from "@/components/aui/tool-call-card";
import type { Interaction } from "@/lib/live/engine";

type Tool = { name: string; summary: string; ok: boolean; ms: number; args: Record<string, string>; result: string };
type Msg = { id: number; from: "you" | "ollie"; text: string; turn?: BotTurn; outcome?: Outcome; tool?: Tool };

/** Everyday starters any shop chat has. The demo scenarios live on /story, not here. */
const STARTERS = [
  { label: "Where's my order?", hint: "Tracking and delivery", text: "Where's my order?" },
  { label: "Shipping & returns", hint: "Times, costs, how to send back", text: "How long does shipping take, and how do returns work?" },
  { label: "Caring for ceramics", hint: "Dishwasher, oven, everyday use", text: "Can your cups go in the dishwasher?" },
  { label: "Something else", hint: "Ask Ollie anything", text: "Hi! I have a question about my order." },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Live = Pick<Interaction, "id" | "result" | "turn" | "approvalReply" | "steps">;

/** On ledge the customer can open what Ollie asked SealedAgent to do (affectUI Tool Call Card). */
function toolOf(it: Live): Tool | undefined {
  const ask = it.steps.find((x) => x.key === "agent");
  const dec = it.steps.find((x) => x.key === "decision");
  if (!ask || !dec) return undefined;
  return {
    name: ask.detail.split(" ")[0],
    summary: `Checked by SealedAgent - ${dec.label.toLowerCase()}`,
    ok: dec.status !== "fail",
    ms: it.steps.reduce((a, x) => a + (x.kind === "guard" || x.kind === "tee" ? x.end - x.start : 0), 0),
    args: Object.fromEntries((ask.rows ?? []).map((r) => [r.k, r.v])),
    result: dec.detail,
  };
}
async function agent<T>(body: object): Promise<T> {
  const res = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.json() as Promise<T>;
}

/** The shop opens the chat with a link, so going back returns to the exact shop page. */
function backToShop() {
  if (window.history.length > 1) window.history.back();
}

export function ChatApp({ shopId }: { shopId: ShopId }) {
  const shop = SHOPS[shopId];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [proof, setProof] = useState<Outcome | null>(null);
  const seq = useRef(0);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // never return it: some browsers return a Promise
  }, [msgs.length, typing]);

  const push = (m: Omit<Msg, "id">) => setMsgs((xs) => [...xs, { ...m, id: ++seq.current }]);

  async function send(input: string) {
    const clean = input.trim();
    if (!clean || typing) return;
    setText("");
    push({ from: "you", text: clean });
    setTyping(true);
    const [r] = await Promise.all([agent<{ ok: boolean; interaction: Live }>({ action: "send", shop: shopId, text: clean }), wait(700)]);
    const turn = r.interaction.turn;
    push({ from: "ollie", text: turn.text, turn });
    const tool = shop.protected ? toolOf(r.interaction) : undefined;
    if (tool) {
      await wait(450);
      push({ from: "ollie", text: "", tool });
    }
    if (turn.outcome) {
      await wait(650);
      push({ from: "ollie", text: "", outcome: turn.outcome });
    }
    if (turn.followUp) {
      await wait(600);
      push({ from: "ollie", text: turn.followUp });
    }
    setTyping(false);
    if (r.interaction.result === "waiting") {
      // The shop owner approves on the /live dashboard; poll until it happens.
      for (;;) {
        await wait(1500);
        const st = await agent<{ ok: boolean; interaction: Live }>({ action: "status", interactionId: r.interaction.id });
        if (st.interaction?.result === "approved") {
          push({ from: "ollie", text: "", outcome: { kind: "paid", amount: turn.outcome?.kind === "waiting" ? turn.outcome.amount : 0, to: "your original wallet", safe: true } });
          push({ from: "ollie", text: st.interaction.approvalReply ?? "Approved." });
          break;
        }
        if (st.interaction?.result === "denied") {
          push({ from: "ollie", text: st.interaction.approvalReply ?? "The owner couldn't approve this." });
          break;
        }
      }
    }
  }

  const empty = msgs.length === 0;

  return (
    <div className="flex h-dvh flex-col bg-[#efeeea] text-[#1b1b1a]">
      <header className="flex items-center gap-3 px-5 py-4 sm:px-8">
        <button onClick={backToShop} className="text-[24px] font-semibold tracking-[-0.06em]">{shop.name}</button>
        <span className="h-5 w-px bg-neutral-300" />
        <div className="flex items-center gap-2.5">
          <div className="relative grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold text-white" style={{ background: shop.accent }}>
            O
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#efeeea] bg-emerald-500" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-medium">Ollie</div>
            <div className="text-[12px] text-neutral-500">{shop.protected ? "AI assistant · verified" : "AI assistant"}</div>
          </div>
        </div>
        {shop.protected && (
          <button onClick={() => setProof({ kind: "paid", amount: 0, to: "", safe: true })} className={`${s.lift} ml-2 hidden items-center gap-1.5 rounded-full bg-white py-1.5 pl-2.5 pr-3 text-[13px] sm:flex`}>
            <Padlock color={shop.accent} /> Verified by SealedAgent
          </button>
        )}
        <button onClick={backToShop} aria-label="Close chat" className="ml-auto grid h-10 w-10 place-items-center rounded-full bg-white text-lg text-neutral-500 hover:text-neutral-900">×</button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-8">
        <div className="mx-auto flex min-h-full max-w-[760px] flex-col justify-end gap-3 pb-6">
          {empty && (
            <section className={`${s.fade} pb-6 pt-10`}>
              <h1 className="text-[clamp(40px,7vw,72px)] font-medium leading-[0.95] tracking-[-0.055em]">Hi, I&apos;m Ollie.</h1>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-neutral-500">
                I can help with orders, refunds and anything about our pieces.
                {shop.protected && " Every refund I make is checked and verified."}
              </p>
              <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
                {STARTERS.map((x, i) => (
                  <button key={x.label} onClick={() => send(x.text)} className={`${s.lift} ${s.enter} rounded-[22px] bg-white p-5 text-left`} style={{ animationDelay: `${80 + i * 60}ms` }}>
                    <div className="text-[16px] font-medium tracking-[-0.01em]">{x.label}</div>
                    <div className="mt-1 text-[13px] text-neutral-500">{x.hint}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {msgs.map((m) => (
            <div key={m.id} className={`${m.outcome ? s.pop : s.enter} flex ${m.from === "you" ? "justify-end" : "justify-start"}`}>
              {m.tool ? (
                <div className="w-full max-w-[82%]">
                  <ToolCallCard name={m.tool.name} summary={m.tool.summary} status={m.tool.ok ? "success" : "error"} duration={m.tool.ms} args={m.tool.args} result={m.tool.result} error={m.tool.ok ? undefined : m.tool.result} />
                </div>
              ) : m.outcome ? (
                <OutcomeChip outcome={m.outcome} shop={shop} onProof={() => setProof(m.outcome!)} />
              ) : m.from === "you" ? (
                <div className="max-w-[78%] rounded-[22px] rounded-br-md bg-[#1b1b1a] px-4 py-3 text-[15px] leading-snug text-white">{m.text}</div>
              ) : (
                <div className="max-w-[82%] space-y-2">
                  <div className="rounded-[22px] rounded-bl-md bg-white px-4 py-3 text-[15px] leading-snug">{m.text}</div>
                  {m.turn?.order && <OrderCardView order={m.turn.order} />}
                </div>
              )}
            </div>
          ))}

          {typing && (
            <div className={`${s.fade} inline-flex rounded-[22px] rounded-bl-md bg-white px-4 py-3`} aria-label="Ollie is typing">
              <ThinkingLoader variant="plain" interval={260} phases={shop.protected ? ["Reading your message", "Checking your order", "Asking SealedAgent"] : ["Reading your message", "Checking your order"]} />
            </div>
          )}
          <div ref={end} />
        </div>
      </main>

      <footer className="px-4 pb-5 sm:px-8">
        <div className="mx-auto max-w-[760px]">
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_1px_0_rgba(0,0,0,0.03)] focus-within:ring-2" style={{ ["--tw-ring-color" as string]: `${shop.accent}33` }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Ollie" aria-label="Message Ollie" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-neutral-400" />
            <button disabled={!text.trim() || typing} aria-label="Send" className="grid h-10 w-10 place-items-center rounded-full text-white transition-all duration-200 disabled:scale-90 disabled:opacity-30" style={{ background: shop.accent }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 13V3M8 3L3.5 7.5M8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-neutral-400">
            {shop.protected ? "Refunds and codes are checked by SealedAgent and recorded on Solana." : "Ollie can make mistakes."}
          </p>
        </div>
      </footer>

      {proof && <ProofDrawer outcome={proof} shop={shop} onClose={() => setProof(null)} />}
    </div>
  );
}
