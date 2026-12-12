"use client";

// Full-screen Ollie chat in the Shelf design language: warm off-white ground, white rounded
// cards, tight large type, pill controls, one accent per shop.
// Interactive pieces from affectUI (MIT): Avatar, Tooltip, HoverCard, ThinkingLoader, ToolCallCard,
// MessageActions, SmartRecommendation, EmailDraft, Rating, Kbd.

import { useEffect, useRef, useState } from "react";
import s from "./chat.module.css";
import { CUSTOMERS, SHOPS, type BotTurn, type CustomerId, type OrderCard, type Outcome, type ShopId } from "./script";
import { OrderCardView, OutcomeChip, Padlock, ProofDrawer } from "./parts";
import { Avatar } from "@/components/aui/avatar";
import { EmailDraft } from "@/components/aui/email-draft";
import { HoverCard } from "@/components/aui/hover-card";
import { Kbd } from "@/components/aui/kbd";
import { MessageActions } from "@/components/aui/message-actions";
import { Rating } from "@/components/aui/rating";
import { SmartRecommendation, type Recommendation } from "@/components/aui/smart-recommendation";
import { ThinkingLoader } from "@/components/aui/thinking-loader";
import { ToolCallCard } from "@/components/aui/tool-call-card";
import { Tooltip } from "@/components/aui/tooltip";
import type { Interaction } from "@/lib/live/engine";

type Tool = { name: string; summary: string; ok: boolean; ms: number; args: Record<string, string>; result: string };
type Kind = "text" | "tool" | "outcome" | "next" | "email" | "rate";
type Msg = { id: number; from: "you" | "ollie"; kind: Kind; at: number; text: string; turn?: BotTurn; outcome?: Outcome; tool?: Tool; next?: Recommendation[]; order?: OrderCard; explorer?: string };

/** Everyday starters any shop chat has. The demo scenarios live on /story, not here. */
const STARTERS = [
  { label: "Where's my order?", hint: "Tracking and delivery", text: "Where's my order?" },
  { label: "Shipping & returns", hint: "Times, costs, how to send back", text: "How long does shipping take, and how do returns work?" },
  { label: "Caring for ceramics", hint: "Dishwasher, oven, everyday use", text: "Can your cups go in the dishwasher?" },
  { label: "Something else", hint: "Ask Ollie anything", text: "Hi! I have a question about my order." },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hhmm = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

type Live = Pick<Interaction, "id" | "result" | "turn" | "approvalReply" | "steps">;

/** On ledge the customer can open what Ollie asked AgentSeal to do (affectUI Tool Call Card). */
function toolOf(it: Live): Tool | undefined {
  const ask = it.steps.find((x) => x.key === "agent");
  const dec = it.steps.find((x) => x.key === "decision");
  if (!ask || !dec) return undefined;
  return {
    name: ask.detail.split(" ")[0],
    summary: `Checked by AgentSeal - ${dec.label.toLowerCase()}`,
    ok: dec.status !== "fail",
    ms: it.steps.reduce((a, x) => a + (x.kind === "guard" || x.kind === "tee" ? x.end - x.start : 0), 0),
    args: Object.fromEntries((ask.rows ?? []).map((r) => [r.k, r.v])),
    result: dec.detail,
  };
}

/** What a customer would sensibly do next after each kind of outcome. */
function nextSteps(outcome: Outcome | "approved" | "denied", protectedShop: boolean): Recommendation[] {
  const rate: Recommendation = { id: "rate", label: "a quick rating", reason: "Tell the shop how Ollie did - it takes one tap.", signal: 1 };
  const email: Recommendation = { id: "email", label: "an email to the shop", reason: "Ollie drafts the email with your order attached - you review it before it goes.", signal: 2 };
  const track: Recommendation = { id: "track", label: "refund timing", reason: protectedShop ? "Refunds settle on Solana devnet in seconds." : "Ask when the refund will arrive.", signal: 3 };
  const proof: Recommendation = { id: "proof", label: "the proof on Solana", reason: "Every decision here is signed and recorded on Solana - check it yourself.", signal: 2 };
  if (outcome === "approved") return [track, rate];
  if (outcome === "denied") return [email, rate];
  if (outcome.kind === "paid") return protectedShop ? [track, proof, rate] : [track, rate];
  if (outcome.kind === "blocked") return [email, proof, rate];
  if (outcome.kind === "waiting") return [{ ...email, label: "photos for the owner", reason: "Send photos of the damage so the owner can approve faster." }, proof];
  return [rate, email];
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
  const [customer, setCustomer] = useState<CustomerId>("guest");
  const [text, setText] = useState("");
  const [proof, setProof] = useState<Outcome | null>(null);
  const [proofLink, setProofLink] = useState<string | undefined>(undefined);
  const [atBottom, setAtBottom] = useState(true);
  const seq = useRef(0);
  const lastOrder = useRef<OrderCard | undefined>(undefined);
  const scroller = useRef<HTMLElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (atBottom) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // never return it: some browsers return a Promise
  }, [msgs.length, typing, atBottom]);

  // Keyboard: "/" focuses the composer, Esc goes back to the shop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = (e.target as HTMLElement).closest("input, textarea, [contenteditable]");
      if (e.key === "/" && !inField) {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape" && !inField && !proof) backToShop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [proof]);

  const push = (m: Omit<Msg, "id" | "at" | "kind" | "text"> & { kind?: Kind; text?: string }) =>
    setMsgs((xs) => [...xs, { kind: "text", text: "", ...m, id: ++seq.current, at: Date.now() }]);

  async function say(textOut: string, gap = 650) {
    setTyping(true);
    await wait(gap);
    push({ from: "ollie", text: textOut });
    setTyping(false);
  }

  async function send(raw: string) {
    const clean = raw.trim();
    if (!clean || typing) return;
    setText("");
    setAtBottom(true);
    push({ from: "you", text: clean });
    setTyping(true);
    const [r] = await Promise.all([agent<{ ok: boolean; interaction: Live }>({ action: "send", shop: shopId, text: clean, customer }), wait(700)]);
    const turn = r.interaction.turn;
    if (turn.order) lastOrder.current = turn.order;
    push({ from: "ollie", text: turn.text, turn });
    const tool = shop.protected ? toolOf(r.interaction) : undefined;
    if (tool) {
      await wait(450);
      push({ from: "ollie", kind: "tool", tool });
    }
    if (turn.outcome) {
      await wait(650);
      push({ from: "ollie", kind: "outcome", outcome: turn.outcome, explorer: r.interaction.steps.find((x) => x.key === "chain")?.rows?.find((x) => x.k === "explorer")?.v });
    }
    if (turn.followUp) {
      await wait(600);
      push({ from: "ollie", text: turn.followUp });
    }
    setTyping(false);
    if (turn.outcome) {
      await wait(500);
      push({ from: "ollie", kind: "next", next: nextSteps(turn.outcome, shop.protected) });
    }
    if (r.interaction.result === "waiting") {
      // The shop owner approves on the /live dashboard; poll until it happens.
      for (;;) {
        await wait(1500);
        const st = await agent<{ ok: boolean; interaction: Live }>({ action: "status", interactionId: r.interaction.id });
        const res = st.interaction?.result;
        if (res === "approved") {
          push({ from: "ollie", kind: "outcome", outcome: { kind: "paid", amount: turn.outcome?.kind === "waiting" ? turn.outcome.amount : 0, to: "your original wallet", safe: true } });
          push({ from: "ollie", text: st.interaction.approvalReply ?? "Approved." });
        }
        if (res === "denied") push({ from: "ollie", text: st.interaction.approvalReply ?? "The owner couldn't approve this." });
        if (res === "approved" || res === "denied") {
          await wait(500);
          push({ from: "ollie", kind: "next", next: nextSteps(res, shop.protected) });
          break;
        }
      }
    }
  }

  /** Next-step choices run locally - they never move money. */
  async function onNext(r: Recommendation) {
    if (r.id === "track") {
      push({ from: "you", text: "When will the money arrive?" });
      await say(shop.protected ? "It's already on its way - Solana settles in seconds, so it should show in your wallet within a minute. Your receipt is the signed record." : "It should show up in your wallet soon.");
    }
    if (r.id === "proof") {
      setProofLink([...msgs].reverse().find((x) => x.explorer)?.explorer);
      setProof({ kind: "paid", amount: 0, to: "", safe: true });
    }
    if (r.id === "email") {
      await say("Here's a draft to the shop team - change anything, then send.", 400);
      push({ from: "ollie", kind: "email", order: lastOrder.current });
    }
    if (r.id === "rate") push({ from: "ollie", kind: "rate" });
  }

  const empty = msgs.length === 0;
  const support = { name: `${shop.name} support`, email: `help@${shop.name}.shop` };

  return (
    <div className="flex h-dvh flex-col bg-[#efeeea] text-[#1b1b1a]">
      {shop.protected && (
        <div className="flex items-center justify-center gap-2 px-4 py-1.5 text-[12px] font-medium text-white" style={{ background: shop.accent }}>
          <Padlock color="#fff" /> AI help protected by AgentSeal - every refund is verified on Solana
        </div>
      )}
      <header className="flex items-center gap-3 px-5 py-4 sm:px-8">
        <button onClick={backToShop} className="text-[24px] font-semibold tracking-[-0.06em]">{shop.name}</button>
        <span className="h-5 w-px bg-neutral-300" />
        <div className="flex items-center gap-2.5">
          <Avatar kind="agent" name="Ollie" seed={`ollie-${shop.id}`} color={shop.accent} size={40} shape="circle" status="online" working={typing} />
          <div className="leading-tight">
            <div className="text-[15px] font-medium">Ollie</div>
            <div className="text-[12px] text-neutral-500" aria-live="polite">{typing ? "typing..." : shop.protected ? "AI assistant · verified" : "AI assistant"}</div>
          </div>
        </div>
        {shop.protected && (
          <HoverCard
            width={300}
            content={
              <div className="p-1 text-[13px] leading-snug">
                <div className="flex items-center gap-1.5 font-semibold"><Padlock color={shop.accent} /> Verified by AgentSeal</div>
                <p className="mt-1.5 text-neutral-600">Ollie can only ask. Public rules decide every refund, a sealed key signs it, and it&apos;s recorded on Solana.</p>
                <ul className="mt-2 grid gap-1 text-neutral-600">
                  <li>✓ Refunds go only to the wallet that paid</li>
                  <li>✓ Reviews and chat can&apos;t set prices</li>
                  <li>✓ Big refunds need the owner</li>
                </ul>
              </div>
            }
          >
            <button onClick={() => setProof({ kind: "paid", amount: 0, to: "", safe: true })} className={`${s.lift} ml-2 hidden items-center gap-1.5 rounded-full bg-white py-1.5 pl-2.5 pr-3 text-[13px] sm:flex`}>
              <Padlock color={shop.accent} /> Verified by AgentSeal
            </button>
          </HoverCard>
        )}
        <label className="ml-auto flex items-center gap-2 rounded-full bg-white py-1.5 pl-3 pr-2 text-[13px] text-neutral-600" title="Demo sign-in: who the shop thinks you are">
          <span className="hidden sm:inline">Signed in as</span>
          <select value={customer} onChange={(e) => setCustomer(e.target.value as CustomerId)} className="rounded-full bg-transparent font-medium text-neutral-900 outline-none">
            {(Object.keys(CUSTOMERS) as CustomerId[]).map((k) => (
              <option key={k} value={k}>{CUSTOMERS[k].name}{CUSTOMERS[k].orders.length ? ` · #${CUSTOMERS[k].orders[0]}` : ""}</option>
            ))}
          </select>
        </label>
        <Tooltip content="Back to the shop" shortcut="Esc" side="bottom">
          <button onClick={backToShop} aria-label="Close chat" className="grid h-10 w-10 place-items-center rounded-full bg-white text-lg text-neutral-500 hover:text-neutral-900">×</button>
        </Tooltip>
      </header>

      <main
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
        className="relative min-h-0 flex-1 overflow-y-auto px-4 sm:px-8"
      >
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

          {msgs.map((m, i) => {
            const firstOfGroup = msgs[i - 1]?.from !== m.from;
            return (
              <div key={m.id} className={`${m.kind === "outcome" ? s.pop : s.enter} flex flex-col ${m.from === "you" ? "items-end" : "items-start"}`}>
                {firstOfGroup && (
                  <div className="mb-1 px-1 text-[11px] text-neutral-400">{m.from === "you" ? "You" : "Ollie"} · {hhmm(m.at)}</div>
                )}
                {m.kind === "tool" && m.tool ? (
                  <div className="w-full max-w-[82%]">
                    <ToolCallCard name={m.tool.name} summary={m.tool.summary} status={m.tool.ok ? "success" : "error"} duration={m.tool.ms} args={m.tool.args} result={m.tool.result} error={m.tool.ok ? undefined : m.tool.result} />
                  </div>
                ) : m.kind === "outcome" && m.outcome ? (
                  <OutcomeChip outcome={m.outcome} shop={shop} onProof={() => { setProofLink(m.explorer); setProof(m.outcome!); }} />
                ) : m.kind === "next" && m.next ? (
                  <div className="w-full max-w-[82%]">
                    <SmartRecommendation title="Suggested next step" options={m.next} onAccept={onNext} defaultOpen />
                  </div>
                ) : m.kind === "email" ? (
                  <div className="w-full max-w-[82%]">
                    <EmailDraft
                      agent="Ollie"
                      reference={m.order ? `Order #${m.order.id}` : "Your order"}
                      account={m.order?.product}
                      amount={m.order ? `${m.order.paidUsdc} USDC` : undefined}
                      status="Needs help"
                      contacts={[support, { name: `${shop.name} owner`, email: `owner@${shop.name}.shop` }]}
                      attachment={m.order ? `order-${m.order.id}.pdf` : null}
                      tones={[
                        { id: "friendly", label: "Friendly", body: (c) => `Hi ${c.name},\n\nI chatted with Ollie about ${m.order ? `order #${m.order.id} (${m.order.product})` : "my order"}. Could someone take a look and get back to me?\n\nThanks so much!` },
                        { id: "brief", label: "Brief", body: (c) => `Hi ${c.name}, please review ${m.order ? `order #${m.order.id}` : "my order"} - details from my chat with Ollie are attached. Thanks.` },
                      ]}
                      link={{ label: "Chat transcript", href: `/chat/${shop.id}` }}
                      onSend={() => say(`Sent. The ${shop.name} team usually replies within a day.`, 500)}
                      onDiscard={() => say("No problem - I'm here if you need anything else.", 400)}
                    />
                  </div>
                ) : m.kind === "rate" ? (
                  <RateCard onRate={(v) => say(v >= 4 ? "Thank you! That made my day." : "Thanks for telling us - I've passed it to the team.", 400)} />
                ) : m.from === "you" ? (
                  <div className="max-w-[78%] rounded-[22px] rounded-br-md bg-[#1b1b1a] px-4 py-3 text-[15px] leading-snug text-white">{m.text}</div>
                ) : (
                  <div data-ui-message className="group max-w-[82%] space-y-2">
                    <div className="rounded-[22px] rounded-bl-md bg-white px-4 py-3 text-[15px] leading-snug">{m.text}</div>
                    {m.turn?.order && (
                      <HoverCard
                        width={260}
                        content={
                          <dl className="grid grid-cols-2 gap-y-1 p-1 text-[12px]">
                            <dt className="text-neutral-500">Order</dt><dd className="text-right font-mono">#{m.turn.order.id}</dd>
                            <dt className="text-neutral-500">Item</dt><dd className="text-right">{m.turn.order.product}</dd>
                            <dt className="text-neutral-500">Paid</dt><dd className="text-right">{m.turn.order.paidUsdc} USDC</dd>
                            <dt className="text-neutral-500">Status</dt><dd className="text-right">Delivered</dd>
                          </dl>
                        }
                      >
                        <button className="block text-left" aria-label={`Order ${m.turn.order.id} details`}>
                          <OrderCardView order={m.turn.order} />
                        </button>
                      </HoverCard>
                    )}
                    <MessageActions text={m.text} actions={["copy", "feedback", "speak"]} reasons={["Not helpful", "Wrong order", "Too slow"]} />
                  </div>
                )}
              </div>
            );
          })}

          {typing && (
            <div className={`${s.fade} inline-flex self-start rounded-[22px] rounded-bl-md bg-white px-4 py-3`} aria-label="Ollie is typing">
              <ThinkingLoader variant="plain" interval={260} phases={shop.protected ? ["Reading your message", "Checking your order", "Asking AgentSeal"] : ["Reading your message", "Checking your order"]} />
            </div>
          )}
          <div ref={end} />
        </div>
      </main>

      {!atBottom && (
        <button
          onClick={() => {
            setAtBottom(true);
            end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
          }}
          className={`${s.pop} fixed bottom-28 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#1b1b1a] px-4 py-2 text-[13px] font-medium text-white shadow-lg`}
        >
          ↓ Latest messages
        </button>
      )}

      <footer className="px-4 pb-5 sm:px-8">
        <div className="mx-auto max-w-[760px]">
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_1px_0_rgba(0,0,0,0.03)] focus-within:ring-2" style={{ ["--tw-ring-color" as string]: `${shop.accent}33` }}>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Ollie" aria-label="Message Ollie" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-neutral-400" />
            <span className="hidden items-center gap-1 text-[11px] text-neutral-400 sm:flex">{text ? <><Kbd keys="enter" /> send</> : <><Kbd>/</Kbd> to type</>}</span>
            <button disabled={!text.trim() || typing} aria-label="Send" className="grid h-10 w-10 place-items-center rounded-full text-white transition-all duration-200 disabled:scale-90 disabled:opacity-30" style={{ background: shop.accent }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 13V3M8 3L3.5 7.5M8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-neutral-400">
            {shop.protected ? "Refunds and codes are checked by AgentSeal and recorded on Solana." : "Ollie can make mistakes."}
          </p>
        </div>
      </footer>

      {proof && <ProofDrawer outcome={proof} shop={shop} explorer={proofLink} onClose={() => { setProof(null); setProofLink(undefined); }} />}
    </div>
  );
}

/** "How did Ollie do?" - affectUI Rating, answered once. */
function RateCard({ onRate }: { onRate: (v: number) => void }) {
  const [v, setV] = useState<number | null>(null);
  return (
    <div className="rounded-[22px] bg-white px-5 py-4">
      <div className="text-[15px] font-medium">How did Ollie do?</div>
      <div className="mt-2 flex items-center gap-3">
        <Rating
          value={v}
          readOnly={v !== null}
          onValueChange={(x) => {
            if (x === null || v !== null) return;
            setV(x);
            onRate(x);
          }}
        />
        {v !== null && <span className={`${s.pop} text-[13px] text-neutral-500`}>Thanks!</span>}
      </div>
    </div>
  );
}
