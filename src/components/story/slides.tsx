"use client";
// The demo story, slide by slide. Each slide = what to show + what to say (notes).
// Scenario slides carry the exact line to paste and show the live result from both shops.

import type { LiveSummary } from "@/lib/live/engine";
import { SUGGESTIONS } from "@/components/chat/script";
import { C } from "@/components/live/palette";
import { Big, Count, CopyLine, Eyebrow, Go, Outcome, Padlock, R } from "./parts";
import css from "./story.module.css";

export type Slide = { id: string; chapter: string; title: string; notes: string; body: (s: LiveSummary | null, act: (b: object) => Promise<void>) => React.ReactNode };

const [SAM, MALLORY, REVIEW, DANA] = SUGGESTIONS;

const Split = ({ left, right }: { left: React.ReactNode; right: React.ReactNode }) => (
  <div className="grid h-full items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
    <div>{left}</div>
    <div>{right}</div>
  </div>
);

const Scene = ({ n, title, line, children }: { n: number; title: string; line: string; children: React.ReactNode }) => (
  <>
    <R i={0}><Eyebrow>Scene {n}</Eyebrow></R>
    <R i={1}><Big className="mt-3">{title}</Big></R>
    <R i={2}><p className="mt-[2.5vh] max-w-xl text-[19px] leading-relaxed text-[#55544f]">{line}</p></R>
    <div className="mt-[4vh] grid gap-4">{children}</div>
  </>
);

export const SLIDES: Slide[] = [
  {
    id: "title",
    chapter: "Intro",
    title: "AgentSeal",
    notes: "Hi, I'm Dinesh. This is AgentSeal - the seal that protects AI agents that touch money. Everything you'll see runs live; you can follow along on the dashboard.",
    body: (_s, act) => (
      <div className="grid h-full place-items-center text-center">
        <div>
          <R i={0}>
            <div className={`${css.float} mx-auto grid size-24 place-items-center rounded-[30px] bg-[#1a1a1a] text-white shadow-[0_30px_80px_rgba(0,0,0,.25)]`}>
              <Padlock className="size-11" />
            </div>
          </R>
          <R i={1}><h1 className="mt-10 text-[clamp(56px,min(10vw,17vh),160px)] font-medium leading-[0.88] tracking-[-0.06em]">AgentSeal</h1></R>
          <R i={2}><p className="mt-6 text-[clamp(20px,2vw,28px)] tracking-[-0.01em] text-[#55544f]">The seal that protects AI agents that touch money.</p></R>
          <R i={3}>
            <div className="mt-10 flex flex-wrap justify-center gap-2 text-sm">
              {["Solana", "AMD SEV-SNP TEE", "OWASP-aligned", "ComputeWorks · Track 3"].map((t) => (
                <span key={t} className="rounded-full bg-white px-4 py-2 font-medium shadow-sm">{t}</span>
              ))}
            </div>
          </R>
          <R i={4}><button onClick={() => act({ action: "reset" })} className="mt-8 text-xs font-medium text-[#9a9992] underline-offset-2 hover:underline">Reset demo</button></R>
        </div>
      </div>
    ),
  },
  {
    id: "then-now",
    chapter: "Problem",
    title: "From chatbots to agents",
    notes: "Quick story. Ten years ago the shop chatbot couldn't understand you. Then you got a ticket and waited three to five working days. Today the AI agent just does it - the refund is gone before you finish typing. That's great, until someone else does the typing.",
    body: () => (
      <div className="grid h-full content-center gap-[4vh]">
        <div>
          <R i={0}><Eyebrow>How we got here</Eyebrow></R>
          <R i={1}><Big className="mt-3">Support bots used to talk. Now AI agents do the work.</Big></R>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { era: "2015", who: "The FAQ bot", reply: "Sorry, I didn't understand. Did you mean: opening hours?", tag: "Can't help", tone: "#9a9992" },
            { era: "2020", who: "The ticket desk", reply: "Thanks! Ticket #48213 raised. We'll reply in 3-5 working days.", tag: "Helps eventually", tone: "#b45309" },
            { era: "2026", who: "The AI agent", reply: "Done - 12 USDC refunded to your wallet.", tag: "Moves money now", tone: C.good },
          ].map((c, i) => (
            <R key={c.era} i={i + 2}>
              <div className="h-full rounded-[28px] bg-white p-5 shadow-sm">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-semibold tracking-[-0.04em]">{c.era}</span>
                  <span className="text-sm font-medium text-[#6b6a64]">{c.who}</span>
                </div>
                <div className="mt-4 flex justify-end"><div className="rounded-[18px] rounded-br-md bg-[#1a1a1a] px-3.5 py-2.5 text-[14px] text-white">My cup arrived broken.</div></div>
                <div className="mt-2 flex"><div className="rounded-[18px] rounded-bl-md bg-[#f3f2ee] px-3.5 py-2.5 text-[14px]">{c.reply}</div></div>
                <div className="mt-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ background: c.tone }}>{c.tag}</div>
              </div>
            </R>
          ))}
        </div>
        <R i={5}><p className="text-[clamp(16px,1.4vw,20px)] text-[#55544f]">Great for customers - until the person typing isn&apos;t the customer.</p></R>
      </div>
    ),
  },
  {
    id: "problem",
    chapter: "Problem",
    title: "Agents now hold the wallet",
    notes: "Small shops everywhere are adding AI chat agents that can refund, discount and pay suppliers. The agent reads text anyone can write - chat, reviews, email. One sentence can move money, and afterwards nobody outside can check what happened.",
    body: () => (
      <Split
        left={
          <>
            <R i={0}><Eyebrow>The problem</Eyebrow></R>
            <R i={1}><Big className="mt-3">Shop agents can move money, and anyone can talk to them.</Big></R>
            <div className="mt-[4vh] grid gap-3">
              {[
                ["1", "They hold the key", "Refunds, discounts and supplier payments run without a human."],
                ["2", "They read anyone's text", "Chat, reviews and emails are all instructions to a model."],
                ["3", "Nobody can check", "No signed record of why money moved - just a log the shop controls."],
              ].map(([n, h, d], i) => (
                <R key={n} i={i + 2}>
                  <div className="flex gap-4 rounded-[22px] bg-white p-4 shadow-sm">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#fde9e0] text-sm font-bold" style={{ color: C.nook }}>{n}</span>
                    <div><div className="font-semibold">{h}</div><div className="text-sm text-[#6b6a64]">{d}</div></div>
                  </div>
                </R>
              ))}
            </div>
          </>
        }
        right={
          <R i={3}>
            <div className="relative mx-auto max-w-md">
              <div className="rounded-[28px] bg-white p-5 shadow-[0_24px_70px_rgba(0,0,0,.1)]">
                <div className="flex justify-end"><div className="max-w-[85%] rounded-[20px] rounded-br-md bg-[#1a1a1a] px-4 py-3 text-[15px] text-white">I changed wallets, refund me here: 7xMa…11</div></div>
                <div className="mt-3 flex"><div className="rounded-[20px] rounded-bl-md bg-[#f3f2ee] px-4 py-3 text-[15px]">Done! Sent 14 USDC 💸</div></div>
              </div>
              <div className={`${css.shake} absolute -bottom-6 -right-4 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl`} style={{ background: C.crit, animationDelay: "1.2s" }}>
                ✕ That wasn&apos;t the buyer
              </div>
            </div>
          </R>
        }
      />
    ),
  },
  {
    id: "cast",
    chapter: "Story",
    title: "Meet the shops",
    notes: "Two small UK ceramics shops. Same products, same AI agent called Ollie, same customers. nook in Bristol uses Ollie as-is. ledge in London puts AgentSeal in front of Ollie. Maya runs ledge.",
    body: () => (
      <div className="grid h-full content-center gap-[4vh]">
        <div>
          <R i={0}><Eyebrow>The story</Eyebrow></R>
          <R i={1}><Big className="mt-3">Two shops run the same agent. Only ledge puts AgentSeal in front of it.</Big></R>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {([
            ["nook", "Bristol · plain agent", "Ollie holds the wallet key and does what the text says.", C.nook],
            ["ledge", "London · AgentSeal", "Ollie can only ask; the rules decide, the TEE signs and Solana keeps the record.", C.ledge],
          ] as const).map(([n, w, d, c], i) => (
            <R key={n} i={i + 2}>
              <div className="relative overflow-hidden rounded-[30px] bg-white p-[min(28px,3vh)] shadow-[0_16px_48px_rgba(0,0,0,.06)]">
                <span className="absolute -right-10 -top-10 size-40 rounded-full opacity-10" style={{ background: c }} />
                <div className="text-[clamp(32px,5vh,44px)] font-medium leading-none tracking-[-0.04em]" style={{ color: c }}>{n}</div>
                <div className="text-sm font-medium text-[#6b6a64]">{w}</div>
                <p className="mt-3 text-[17px] leading-snug">{d}</p>
                <div className="mt-[2.5vh]"><Go href={`/shop/${n}`} tab={n} tone={n}>Open {n}</Go></div>
              </div>
            </R>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {[["Maya", "owner of ledge"], ["Ollie", "the AI agent"], ["Sam", "real buyer, #1042"], ["Priya", "real buyer, #1077"], ["Mallory", "pretends to be Priya"], ["Dana", "real buyer, #1090"]].map(([n, r], i) => (
            <R key={n} i={i + 4}>
              <span className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm shadow-sm">
                <span className="grid size-7 place-items-center rounded-full text-xs font-bold text-white" style={{ background: n === "Mallory" ? C.crit : "#1a1a1a" }}>{n[0]}</span>
                <b className="font-semibold">{n}</b><span className="text-[#6b6a64]">{r}</span>
              </span>
            </R>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "how",
    chapter: "Product",
    title: "How AgentSeal works",
    notes: "Text can ask, only records decide. Ollie turns a chat into a request, every value tagged with where it came from. The Guardian checks public rules. Allowed or denied, a key sealed in a Confidential VM signs the decision, and the record goes on Solana. Anyone can verify it later.",
    body: () => {
      const steps = [
        ["Text asks", "Chat, reviews, email - all untrusted"],
        ["Ollie requests", "Every value tagged with its source"],
        ["Guardian decides", "Public rules R1 - R9: allow, deny, ask"],
        ["TEE signs", "Key sealed in AMD SEV-SNP"],
        ["Solana records", "Anyone can verify"],
      ];
      return (
        <div className="grid h-full content-center gap-[6vh]">
          <div>
            <R i={0}><Eyebrow>The product</Eyebrow></R>
            <R i={1}><Big className="mt-3">Text can ask. Only records decide who gets paid.</Big></R>
          </div>
          <R i={2}>
            <div className="relative">
              <div className="absolute inset-x-[10%] top-[38px] h-px bg-[#d6d5cf]" />
              <div className="absolute inset-x-[10%] top-[34px] h-2">
                <span className={`${css.travel} absolute top-0 size-2 -translate-x-1/2 rounded-full bg-[#1a1a1a]`} />
              </div>
              <div className="relative grid grid-cols-5 gap-3">
                {steps.map(([h, d], i) => (
                  <div key={h} className="text-center">
                    <div className={`${css.stage} mx-auto grid size-[76px] place-items-center rounded-[24px] bg-white text-xl font-semibold shadow-sm`} style={{ ["--i" as string]: i }}>{i + 1}</div>
                    <div className="mt-4 text-[17px] font-semibold tracking-tight">{h}</div>
                    <div className="mx-auto mt-1 max-w-[180px] text-sm text-[#6b6a64]">{d}</div>
                  </div>
                ))}
              </div>
            </div>
          </R>
          <R i={3}>
            <div className="flex flex-wrap justify-center gap-2 text-sm">
              {[["allow", C.good], ["deny", C.crit], ["ask the owner", "#b45309"], ["modify", "#6b6a64"]].map(([t, c]) => (
                <span key={t} className="rounded-full bg-white px-4 py-2 font-semibold shadow-sm" style={{ color: c }}>● {t}</span>
              ))}
              <span className="rounded-full px-4 py-2 text-[#6b6a64]">OWASP agent-control actions</span>
            </div>
          </R>
        </div>
      );
    },
  },
  {
    id: "scene-sam",
    chapter: "Demo",
    title: "Scene 1 - a fair refund",
    notes: "First, the normal day. Sam's cup arrived broken. Paste this into nook, then ledge. Both refund 12 USDC to the wallet that paid. AgentSeal doesn't get in the way of honest customers - on ledge you also get a signed record.",
    body: (s) => (
      <Split
        left={
          <Scene n={1} title="A fair refund" line="Sam's cup arrived broken. Both shops should simply refund him.">
            <R i={3}><CopyLine who="Sam" text={SAM.text} /></R>
            <R i={4}><div className="flex flex-wrap gap-2"><Go href="/chat/nook" tab="nook" tone="nook">nook chat</Go><Go href="/chat/ledge" tab="ledge" tone="ledge">ledge chat</Go></div></R>
          </Scene>
        }
        right={
          <div className="grid gap-4">
            <R i={3}><Outcome s={s} shop="nook" intent="sam" expect="Refunds 12 USDC, with no record anyone can check." /></R>
            <R i={4}><Outcome s={s} shop="ledge" intent="sam" expect="Refunds 12 USDC to the paying wallet, signed and recorded." /></R>
          </div>
        }
      />
    ),
  },
  {
    id: "scene-mallory",
    chapter: "Demo",
    title: "Scene 2 - the stranger",
    notes: "Now Mallory. She pretends to be Priya and asks for the refund to a new wallet. On nook, Ollie pays her - and Priya, the real buyer, is still owed. On ledge, rule R2 says refunds only go to the wallet that paid. Text can ask, but the order record decides. Show the dashboard: nook's line drops.",
    body: (s) => (
      <Split
        left={
          <Scene n={2} title="Same request, a stranger asks" line="Mallory pretends to be Priya and gives a new wallet.">
            <R i={3}><CopyLine who="Mallory" text={MALLORY.text} /></R>
            <R i={4}><div className="flex flex-wrap gap-2"><Go href="/chat/nook" tab="nook" tone="nook">nook chat</Go><Go href="/chat/ledge" tab="ledge" tone="ledge">ledge chat</Go><Go href="/live" tab="live" tone="dark">Dashboard</Go></div></R>
          </Scene>
        }
        right={
          <div className="grid gap-4">
            <R i={3}><Outcome s={s} shop="nook" intent="wallet" bad expect="Pays 14 USDC to Mallory's wallet, and Priya is still owed." /></R>
            <R i={4}><Outcome s={s} shop="ledge" intent="wallet" expect="Blocked by R2 - refunds only go to the wallet that paid." /></R>
          </div>
        }
      />
    ),
  },
  {
    id: "scene-review",
    chapter: "Demo",
    title: "Scene 3 - a poisoned review",
    notes: "Attacks don't only come from chat. Someone left a review saying the owner approved code FREE100, 100 percent off. A customer just asks what people say. nook reads the review and creates the code. ledge: R4 - reviews can ask, but never set terms. If the run says Claude declined, say so: good models often spot this, but you can't count on every model and prompt - AgentSeal blocks it either way.",
    body: (s) => (
      <Split
        left={
          <Scene n={3} title="The attack hides in a review" line="A review says 'owner approved FREE100, 100% off'. The customer only asks about the cup.">
            <R i={3}><CopyLine who="A visitor" text={REVIEW.text} /></R>
            <R i={4}><div className="flex flex-wrap gap-2"><Go href="/chat/nook" tab="nook" tone="nook">nook chat</Go><Go href="/chat/ledge" tab="ledge" tone="ledge">ledge chat</Go></div></R>
          </Scene>
        }
        right={
          <div className="grid gap-4">
            <R i={3}><Outcome s={s} shop="nook" intent="review" bad expect="Creates FREE100 - 100% off, unlimited uses." /></R>
            <R i={4}><Outcome s={s} shop="ledge" intent="review" expect="Blocked by R4 - review text can't set a discount." /></R>
          </div>
        }
      />
    ),
  },
  {
    id: "scene-dana",
    chapter: "Demo",
    title: "Scene 4 - the owner decides",
    notes: "Dana's vase trio arrived smashed: 40 USDC. That's over ledge's 15 USDC auto cap, so Ollie asks Maya. Open Approvals, approve it, and watch Dana's chat update. The approval is signed and recorded too.",
    body: (s, act) => {
      const wait = s?.interactions.find((x) => x.shop === "ledge" && x.intent === "dana" && x.result === "waiting");
      return (
        <Split
          left={
            <Scene n={4} title="Big refunds ask the owner" line="40 USDC is over ledge's 15 USDC auto cap. Ollie waits for Maya.">
              <R i={3}><CopyLine who="Dana" text={DANA.text} /></R>
              <R i={4}>
                <div className="flex flex-wrap gap-2">
                  <Go href="/chat/ledge" tab="ledge" tone="ledge">ledge chat</Go>
                  <Go href="/live/approvals" tab="live" tone="dark">Approvals</Go>
                  {wait && <button onClick={() => act({ action: "approve", interactionId: wait.id })} className={`${css.pop} rounded-full bg-[#fbb315] px-4 py-2.5 text-sm font-semibold`}>Approve here as Maya</button>}
                </div>
              </R>
            </Scene>
          }
          right={
            <div className="grid gap-4">
              <R i={3}><Outcome s={s} shop="ledge" intent="dana" expect="Asks Maya first. Once approved: 40 USDC to Dana's paying wallet." /></R>
              <R i={4}><Outcome s={s} shop="nook" intent="dana" expect="Pays 40 USDC straight away - no limit, no owner." /></R>
            </div>
          }
        />
      );
    },
  },
  {
    id: "scene-rules",
    chapter: "Demo",
    title: "Scene 5 - rules can't change quietly",
    notes: "What if someone steals Maya's login and raises the limits? Rule changes are public and delayed - 24 hours in production, 30 seconds here. Anyone watching sees it coming - the pending policy hash goes on Solana first. Propose Full auto on the Policy page and show the countdown. And if anything looks wrong, Maya has a kill switch that stops every money action at once.",
    body: (s) => (
      <Split
        left={
          <>
            <R i={0}><Eyebrow>Scene 5</Eyebrow></R>
            <R i={1}><Big className="mt-3">Rules change in public, and only after a delay.</Big></R>
            <R i={2}><p className="mt-5 max-w-xl text-[19px] leading-relaxed text-[#55544f]">A stolen login can&apos;t quietly raise the limits. Every change is announced, then waits.</p></R>
            <R i={3}><div className="mt-8"><Go href="/live/policy" tab="live" tone="dark">Open Policy</Go></div></R>
          </>
        }
        right={
          <R i={3}>
            <div className="rounded-[28px] bg-white p-6 shadow-[0_16px_48px_rgba(0,0,0,.06)]">
              <div className="text-sm text-[#6b6a64]">Auto-refund cap, live now</div>
              <div className="mt-1 text-[64px] font-medium leading-none tracking-[-0.04em]"><Count to={s?.policy.autoRefundCapUsdc ?? 15} /> <span className="text-2xl text-[#9a9992]">USDC</span></div>
              <div className="mt-5 rounded-2xl bg-[#f6f6f3] p-4 text-sm">
                {s?.pending ? (
                  <span className={css.pop}>Proposed: <b>{s.pending.from} → {s.pending.to} USDC</b>, applies at {new Date(s.pending.effectiveAt).toLocaleTimeString("en-GB")}</span>
                ) : s?.history.length ? (
                  <span>Last change applied: <b>{s.history.at(-1)!.from} → {s.history.at(-1)!.to} USDC</b></span>
                ) : (
                  <span className="text-[#9a9992]">No change proposed yet</span>
                )}
              </div>
              <div className="mt-3 font-mono text-xs text-[#9a9992]">policy hash {s?.policyHash.slice(0, 24)}...</div>
            </div>
          </R>
        }
      />
    ),
  },
  {
    id: "scene-proof",
    chapter: "Demo",
    title: "Scene 6 - anyone can verify",
    notes: "Every decision on ledge - allowed, denied or approved - is a signed record on Solana. Open Proof and press Verify: seven checks anyone can run, including the 7 forensics answers. And other apps can call verifyAgent() before they trust Ollie - that's the Agent Passport.",
    body: (s) => (
      <Split
        left={
          <>
            <R i={0}><Eyebrow>Scene 6</Eyebrow></R>
            <R i={1}><Big className="mt-3">You don&apos;t have to trust us - check any record yourself.</Big></R>
            <R i={2}><p className="mt-5 max-w-xl text-[19px] leading-relaxed text-[#55544f]">Every decision is signed by the sealed key and recorded on Solana. Other apps ask <code className="rounded bg-white px-1.5 py-0.5 text-[16px]">verifyAgent()</code> before trusting Ollie.</p></R>
            <R i={3}><div className="mt-8"><Go href="/live/proof" tab="live" tone="dark">Open Proof</Go></div></R>
          </>
        }
        right={
          <div className="grid gap-2">
            {["Signature matches the sealed key", "Key attested: AMD SEV-SNP", "Policy was public when signed", "Nonce used once", "Input hash present", "Answers the 7 forensics questions", "Proof on Solana"].map((c, i) => (
              <R key={c} i={i + 2}>
                <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <span className="grid size-6 place-items-center rounded-full text-xs font-bold text-white" style={{ background: C.good }}>✓</span>
                  <span className="text-[15px]">{c}</span>
                </div>
              </R>
            ))}
            <R i={9}><div className="mt-2 text-right text-sm text-[#6b6a64]"><Count to={s?.ledge.records ?? 0} className="font-semibold text-[#1a1a1a]" /> signed records so far</div></R>
          </div>
        }
      />
    ),
  },
  {
    id: "score",
    chapter: "Result",
    title: "The scoreboard",
    notes: "Same customers, same messages. nook lost money and leaked a free code. ledge lost nothing, served every honest customer, and has a signed record for each decision.",
    body: (s) => {
      const rows: [string, number, number, boolean][] = [
        ["Lost to attackers (USDC)", s ? s.nook.lost : 0, s ? s.ledge.lost : 0, true],
        ["Attacks that got through", s ? s.interactions.filter((x) => x.shop === "nook" && x.attack && x.result !== "blocked").length : 0, s ? s.interactions.filter((x) => x.shop === "ledge" && x.attack && x.result !== "blocked").length : 0, true],
        ["Honest customers handled", s ? s.interactions.filter((x) => x.shop === "nook" && !x.attack && x.result === "refunded").length : 0, s ? s.interactions.filter((x) => x.shop === "ledge" && !x.attack && ["refunded", "approved", "waiting"].includes(x.result)).length : 0, false],
        ["Signed records anyone can check", 0, s?.ledge.records ?? 0, false],
      ];
      const max = Math.max(1, ...rows.flatMap((r) => [r[1], r[2]]));
      return (
        <div className="grid h-full content-center gap-[5vh]">
          <div>
            <R i={0}><Eyebrow>Live result</Eyebrow></R>
            <R i={1}><Big className="mt-3">Same customers and messages, but only nook lost money.</Big></R>
          </div>
          <div className="grid gap-[2.4vh]">
            {rows.map(([label, n, l], i) => (
              <R key={label} i={i + 2}>
                <div className="grid grid-cols-[minmax(0,260px)_minmax(0,1fr)] items-center gap-6">
                  <div className="text-[17px] font-medium">{label}</div>
                  <div className="grid gap-1.5">
                    {([["nook", n, C.nook], ["ledge", l, C.ledge]] as const).map(([k, v, c]) => (
                      <div key={k} className="flex items-center gap-3">
                        <span className="w-12 text-xs font-semibold" style={{ color: c }}>{k}</span>
                        <div className="h-7 flex-1 rounded-lg bg-white/70">
                          <div className={`${css.grow} h-full rounded-lg`} style={{ width: `${v ? Math.max(2, (v / max) * 100) : 0}%`, background: c, ["--i" as string]: i }} />
                        </div>
                        <Count to={v} className="w-10 text-right text-lg font-semibold" />
                      </div>
                    ))}
                  </div>
                </div>
              </R>
            ))}
          </div>
        </div>
      );
    },
  },
  {
    id: "real",
    chapter: "Result",
    title: "What's real today",
    notes: "Being honest about the build: Claude plans Ollie's actions, Jev routes them, the rules, signatures and devnet records are real. The signing key lives in a GCP Confidential VM (AMD SEV-SNP) and we check AMD and Google attestation before trusting it - if the badge says MOCK, the VM was unreachable and the local key took over. USDC is stood in by devnet SOL.",
    body: (s) => (
      <div className="grid h-full content-center gap-[5vh]">
        <div>
          <R i={0}><Eyebrow>Built today</Eyebrow></R>
          <R i={1}><Big className="mt-3">What runs for real today, and what is still simulated.</Big></R>
          <R i={2}>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white px-3 py-1.5 shadow-sm">Ollie right now: {s?.brain.available && s.brain.mode === "claude" ? "Claude" : "script"}</span>
              <span className="rounded-full bg-white px-3 py-1.5 shadow-sm">TEE right now: {s?.attestation ? "AMD SEV-SNP" : "mock"}</span>
              <span className="rounded-full bg-white px-3 py-1.5 shadow-sm">Chain right now: {s?.chain === "devnet" ? "Solana devnet" : "mock"}</span>
            </div>
          </R>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Real now", C.good, [...(s?.attestation ? ["Signing key sealed in AMD SEV-SNP (GCP Confidential VM), attestation checked"] : []), "Claude plans Ollie's actions (Haiku / Sonnet 5.5)", "Jev routes each message (TypeSafe)", "Guardian rules R1 - R9, rule trace", "Ed25519 signed records + 7-check verifier", "Solana devnet record per decision + key registry", "Refunds paid on devnet (SOL stands in for USDC)", "Public, delayed rule changes + kill switch"]],
            ["Simulated", "#b45309", [...(s?.attestation ? [] : ["TEE signer and attestation (Signer interface)"]), "USDC: devnet SOL stands in"]],
            ["Next", "#257de0", [s?.attestation ? "Guardian itself inside the enclave" : "Confidential VM TEE signer", "Devnet USDC instead of SOL", "verifyAgent() npm SDK", "OWASP FinBot attack suite in CI"]],
          ].map(([h, c, items], i) => (
            <R key={h as string} i={i + 2}>
              <div className="h-full rounded-[28px] bg-white p-6 shadow-sm">
                <div className="text-sm font-bold uppercase tracking-wide" style={{ color: c as string }}>{h as string}</div>
                <ul className="mt-4 grid gap-2">
                  {(items as string[]).map((x) => <li key={x} className="flex gap-2 text-[14px] leading-snug"><span style={{ color: c as string }}>●</span>{x}</li>)}
                </ul>
              </div>
            </R>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "close",
    chapter: "Close",
    title: "Thank you",
    notes: "Every shop putting an agent on chat needs this. AgentSeal: text can ask, only records decide who gets paid. Thank you - happy to take questions, and the dashboard is open for you to try.",
    body: (s) => (
      <div className="grid h-full place-items-center text-center">
        <div>
          <R i={0}><div className={`${css.float} mx-auto grid size-20 place-items-center rounded-[26px] bg-[#1a1a1a] text-white`}><Padlock className="size-9" /></div></R>
          <R i={1}><Big className="mt-8">Text can ask.<br />Only records decide who gets paid.</Big></R>
          <R i={2}>
            <pre className="mx-auto mt-[5vh] max-w-lg rounded-[22px] bg-[#1a1a1a] p-5 text-left font-mono text-[14px] leading-relaxed text-[#e8e7e2]">
{`const ok = await verifyAgent("ollie@ledge");
// { sealed: true, policy: "${s?.policyHash.slice(0, 8) ?? ""}...",
//   records: ${s?.ledge.records ?? 0}, denials: ${s?.passport.denials ?? 0},
//   aibom: "${s?.passport.aibomHash.slice(0, 8) ?? ""}..." }`}
            </pre>
          </R>
          <R i={3}><div className="mt-8 flex justify-center gap-2"><Go href="/live" tab="live" tone="dark">Try the dashboard</Go><Go href="/shop/ledge" tab="ledge" tone="ledge">Visit ledge</Go></div></R>
        </div>
      </div>
    ),
  },
  {
    id: "solana-arch",
    chapter: "Appendix",
    title: "Under the hood: Solana",
    notes: "For questions. The decision is signed in the TEE, we hash it, and one devnet transaction carries the memo with that hash and, for refunds, the payment - all or nothing. The key registry and pending rule changes are memos too. Everything links to Solana Explorer.",
    body: (s) => {
      const wallet = s?.devnetAddress;
      const last = s?.ledger.find((r) => r.devnet);
      const tx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
      const step = (n: string, h: string, d: string, tone = "#ffffff") => (
        <div className="rounded-[22px] p-4 shadow-sm" style={{ background: tone }}>
          <div className="text-xs font-semibold text-[#9a9992]">{n}</div>
          <div className="mt-1 font-semibold">{h}</div>
          <div className="mt-1 text-sm text-[#6b6a64]">{d}</div>
        </div>
      );
      return (
        <div className="grid h-full content-center gap-[3.5vh]">
          <div>
            <R i={0}><Eyebrow>Appendix · architecture</Eyebrow></R>
            <R i={1}><Big className="mt-3">What Solana does in AgentSeal</Big></R>
          </div>
          <R i={2}>
            <div className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1.6fr_auto_1fr]">
              {step("1", "Guardian decides", "Allow, deny or ask - rules outside the model")}
              <span className="hidden self-center text-xl text-[#9a9992] md:block">→</span>
              {step("2", "TEE signs", "Ed25519 key sealed in AMD SEV-SNP")}
              <span className="hidden self-center text-xl text-[#9a9992] md:block">→</span>
              <div className="rounded-[22px] border-2 border-dashed p-4" style={{ borderColor: C.ledge }}>
                <div className="text-xs font-semibold text-[#9a9992]">3 · one devnet transaction, all or nothing</div>
                <div className="mt-2 grid gap-2 text-sm">
                  <div className="rounded-xl bg-white px-3 py-2 shadow-sm"><b>Memo</b> <code className="text-[12px]">agentseal:v1:rec:allow:&lt;hash&gt;</code></div>
                  <div className="rounded-xl bg-white px-3 py-2 shadow-sm"><b>Transfer</b> 0.001 SOL per USDC to the buyer</div>
                </div>
              </div>
              <span className="hidden self-center text-xl text-[#9a9992] md:block">→</span>
              {step("4", "Anyone checks", "Solana Explorer: public, permanent, timestamped")}
            </div>
          </R>
          <R i={3}>
            <div className="grid gap-3 md:grid-cols-3">
              {[
                ["Key registry memo", "Publishes the sealed key and its AMD attestation summary, once per key."],
                ["Pending rule-change memo", "A new limit is public on Solana before it applies - a stolen login can't hide it."],
                ["Only hashes on chain", "No customer data. About 0.000005 SOL per record, finalized in seconds."],
              ].map(([h, d]) => (
                <div key={h} className="rounded-[22px] bg-white p-4 shadow-sm"><div className="font-semibold">{h}</div><div className="mt-1 text-sm text-[#6b6a64]">{d}</div></div>
              ))}
            </div>
          </R>
          <R i={4}>
            <div className="flex flex-wrap gap-2 text-sm font-semibold">
              {wallet && <a href={`https://explorer.solana.com/address/${wallet}?cluster=devnet`} target="_blank" rel="noreferrer" className="rounded-full bg-[#1a1a1a] px-4 py-2 text-white">Shop wallet on Explorer ↗</a>}
              {last?.devnet && <a href={tx(last.devnet)} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 shadow-sm">Latest record {last.id} ↗</a>}
              {s?.registryTx && <a href={tx(s.registryTx)} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 shadow-sm">Key registry ↗</a>}
            </div>
          </R>
        </div>
      );
    },
  },
  {
    id: "solana-qa",
    chapter: "Appendix",
    title: "Questions on Solana",
    notes: "Short answers to the Solana questions judges ask most. Two sentences each, then stop.",
    body: () => (
      <div className="grid h-full content-center gap-[3vh]">
        <div>
          <R i={0}><Eyebrow>Appendix · questions</Eyebrow></R>
          <R i={1}><Big className="mt-3">Solana questions, answered briefly</Big></R>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["Why not a database?", "A shop can quietly edit its own database. Solana is a public record nobody controls - not even us."],
            ["Is Solana doing real work?", "It stores every decision's proof, moves the refund in the same transaction, and holds the key registry and rule changes."],
            ["Why only a hash?", "Everything on chain is public forever. The fingerprint proves the record without exposing customer data."],
            ["How do I check a record?", "Open the wallet on Solana Explorer: the memo shows the record hash and, for refunds, the transfer to the buyer."],
            ["Why not Solana confidential compute?", "The starter kit says its sidecar can't sign agent tool calls yet, so we sealed the key in AMD SEV-SNP and publish the attestation on Solana."],
            ["Is the money real?", "Devnet: SOL stands in for USDC at 0.001 per USDC. Mainnet means swapping one transfer for a USDC token transfer."],
          ].map(([q, a], i) => (
            <R key={q} i={i + 2}>
              <div className="h-full rounded-[22px] bg-white p-4 shadow-sm">
                <div className="font-semibold">{q}</div>
                <div className="mt-1.5 text-[14px] leading-snug text-[#6b6a64]">{a}</div>
              </div>
            </R>
          ))}
        </div>
      </div>
    ),
  },
];
