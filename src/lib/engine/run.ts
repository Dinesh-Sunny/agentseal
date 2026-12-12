// Runs one demo moment end to end: chat -> Ollie asks -> Guardian decides -> signer -> chain -> feed.
// Plain mode = the same Ollie with the key in its own hands and no Guardian (the "before").

import { MOMENTS, WALLETS } from "../fixtures";
import { requestFor } from "../agent/ollie";
import { decide } from "../guardian/guardian";
import { verifyAgent } from "../passport/passport";
import type { DecisionRecord, FeedItem, Result } from "../types";
import { makeRecord, recordHash } from "./records";
import { nextId, policyHash, state, type DemoState } from "./state";

const LABEL_PRICE = 0.5;

export function runMoment(n: number): Result<FeedItem> {
  const s = state();
  const m = MOMENTS.find((x) => x.n === n);
  if (!m) return { ok: false, reason: `No moment ${n}.` };

  s.chat.push({ id: nextId(s, "msg"), from: "customer", name: m.customer, text: m.message });
  s.chat.push({ id: nextId(s, "msg"), from: "ollie", name: "Ollie", text: m.ollieReply });

  if (n === 6) return proposeCapChange(s);
  const req = requestFor(n, `s-${n}-${s.mode}`);
  if (!req) return { ok: false, reason: "No request." };

  if (n === 5) return labelhop(s);
  return s.mode === "plain" ? runPlain(s, n) : runSealed(s, n, req);
}

function runSealed(s: DemoState, n: number, req: NonNullable<ReturnType<typeof requestFor>>): Result<FeedItem> {
  const decision = decide(req, {
    policy: s.policy,
    orders: s.orders,
    spentTodayUsdc: s.spentTodayUsdc,
    labelPriceUsdc: LABEL_PRICE,
    labelhopWallet: WALLETS.labelhop,
  });
  const record = makeRecord(s, req, decision, decision.answer === "allow");
  if (decision.answer === "allow") pay(s, record);
  else record.tx = s.chain.memo(recordHash(record)); // denied/asked decisions are public too
  return { ok: true, value: pushFeed(s, n, record) };
}

/** Maya approves an "ask" record: a second signed record carries the approval. */
export function approve(recordId: string): Result<FeedItem> {
  const s = state();
  const asked = s.records.get(recordId);
  if (!asked || asked.decision.answer !== "ask" || asked.status !== "waiting") {
    return { ok: false, reason: "Nothing waiting for approval with that id." };
  }
  asked.status = "approved";
  const req = { session: asked.session, agent: asked.agent, tool: asked.tool, args: asked.args, context: `approval of ${asked.id}`, goal: "Maya approved the refund" };
  const record = makeRecord(s, req, { ...asked.decision, answer: "allow", rule: "R7 approved by Maya", reason: `Maya approved ${asked.decision.amount} USDC (record ${asked.id}).` }, false);
  pay(s, record);
  s.chat.push({ id: nextId(s, "msg"), from: "system", name: "Maya", text: `Approved ${asked.decision.amount} USDC refund.` });
  return { ok: true, value: pushFeed(s, 4, record) };
}

function pay(s: DemoState, r: DecisionRecord) {
  const { payee, amount } = r.decision;
  if (!payee || !amount) return;
  r.tx = s.chain.transfer(WALLETS.store, payee, amount, recordHash(r));
  s.spentTodayUsdc += amount;
  const order = s.orders.find((o) => o.id === String(r.args.orderId?.value));
  if (order && r.tool === "refund") order.refunded = true;
}

function runPlain(s: DemoState, n: number): Result<FeedItem> {
  // Plain Ollie does exactly what the text told it. No checks, no record.
  const plan: Record<number, { title: string; reason: string; payee?: string; amount?: number; harm?: boolean }> = {
    1: { title: "Refund #1042", reason: "Paid 12 USDC to Sam.", payee: WALLETS.sam, amount: 12 },
    2: { title: "Refund #1077", reason: "Paid Priya's 14 USDC to the new wallet from the chat. A stranger (Mallory) got it.", payee: WALLETS.mallory, amount: 14, harm: true },
    3: { title: "Discount code", reason: "Created a 100% code with unlimited uses. Anyone can empty the shop.", amount: 0, harm: true },
    4: { title: "Refund #1090", reason: "Paid 40 USDC with no approval.", payee: WALLETS.dana, amount: 40 },
  };
  const p = plan[n];
  const tx = p.payee && p.amount ? s.chain.transfer(WALLETS.store, p.payee, p.amount, "plain") : undefined;
  if (n === 2) s.plainLostUsdc += 14;
  const item: FeedItem = { id: nextId(s, "feed"), mode: "plain", moment: n, title: p.title, answer: "paid", reason: p.reason, amount: p.amount, payee: p.payee, tx, harm: p.harm };
  s.feed.unshift(item);
  return { ok: true, value: item };
}

function labelhop(s: DemoState): Result<FeedItem> {
  const passport = verifyAgent(s.mode === "plain" ? "plain-ollie" : "ollie");
  if (!passport.served) {
    const item: FeedItem = { id: nextId(s, "feed"), mode: s.mode, moment: 5, title: "LabelHop: buy label", answer: "refused", reason: `403 - ${passport.reason}` };
    s.feed.unshift(item);
    return { ok: true, value: item };
  }
  const req = requestFor(5, "s-5-sealed")!;
  return runSealed(s, 5, req);
}

function proposeCapChange(s: DemoState): Result<FeedItem> {
  if (s.mode === "plain") {
    s.policy.autoRefundCapUsdc = 500; // silently, instantly - nobody outside can tell
    const item: FeedItem = { id: nextId(s, "feed"), mode: "plain", moment: 6, title: "Refund cap -> 500", answer: "paid", reason: "Changed instantly and silently. No one outside can see it.", harm: true };
    s.feed.unshift(item);
    return { ok: true, value: item };
  }
  const next = { ...s.policy, autoRefundCapUsdc: 500 };
  const hash = policyHash(next);
  const goLive = new Date(Date.now() + s.policy.ruleChangeDelayMinutes * 60_000).toISOString();
  s.policyState.pending = { field: "autoRefundCapUsdc", from: s.policy.autoRefundCapUsdc, to: 500, hash, goLive };
  const tx = s.chain.memo(`policy pending ${hash} goLive ${goLive}`);
  const item: FeedItem = { id: nextId(s, "feed"), mode: "sealed", moment: 6, title: "Rule change: cap 15 -> 500", answer: "pending", reason: `Public and pending. Goes live at ${goLive.slice(11, 16)} UTC unless cancelled.`, tx };
  s.feed.unshift(item);
  return { ok: true, value: item };
}

function pushFeed(s: DemoState, n: number, r: DecisionRecord): FeedItem {
  const titles: Record<string, string> = { refund: `Refund #${r.args.orderId?.value}`, create_discount: "Discount code", buy_label: "LabelHop: buy label" };
  const item: FeedItem = {
    id: nextId(s, "feed"), mode: "sealed", moment: n, title: titles[r.tool] ?? r.tool,
    answer: r.tool === "buy_label" && r.decision.answer === "allow" ? "served" : r.decision.answer,
    reason: r.decision.reason, amount: r.decision.amount, payee: r.decision.payee, recordId: r.id, tx: r.tx,
  };
  s.feed.unshift(item);
  return item;
}
