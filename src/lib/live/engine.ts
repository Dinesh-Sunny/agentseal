// Live engine behind the shop chats and the /live dashboard. One state per shop.
// nook = plain agent (holds the key, no checks). ledge = every money action goes through the
// Guardian, is signed by the (mock) TEE signer and recorded on the (mock) chain.
// Each chat message becomes an Interaction with the full lifecycle as Steps.

import { randomBytes } from "node:crypto";
import { ORDERS, WALLETS, type Order } from "../fixtures";
import basePolicy from "../guardian/policy.json";
import { decide, type RuleStep } from "../guardian/guardian";
import { createMockSigner, sha256, verifySignature, type Signer } from "../tee/signer";
import { createRemoteSigner, teeConfigured, type RemoteSigner } from "../tee/remote";
import { createMockChain, type Chain, type TxResult } from "../chain/chain";
import { CUSTOMERS, intentOf, ORDER_CARDS, reply, SHOPS, type BotTurn, type CustomerId, type Intent, type Outcome, type ShopId } from "@/components/chat/script";
import { brainAvailable, lastBrainError, think, type Brain } from "../agent/brain";
import { systemPrompt } from "../agent/prompt";
import { anchorMemo, devnetAddress, devnetEnabled, explorerTx, payerAddress, seedBytes, SOL_PER_USDC } from "../chain/devnet";
import type { Tagged, Tool, ToolRequest } from "../types";

export type StepStatus = "ok" | "fail" | "warn" | "info";
export type StepKind = "input" | "llm" | "tool" | "guard" | "tee" | "chain" | "reply";
export interface Step {
  key: string;
  kind: StepKind;
  /** ms from the start of the interaction (mock timings until the real model and chain are wired) */
  start: number;
  end: number;
  label: string;
  status: StepStatus;
  detail: string;
  rows?: { k: string; v: string; tag?: "trusted" | "untrusted" }[];
  rules?: RuleStep[];
}

export interface LiveRecord {
  v: 1;
  id: string;
  time: string;
  tool: Tool;
  args: Record<string, Tagged<string | number>>;
  inputHash: string;
  policyHash: string;
  answer: string;
  rule: string;
  reason: string;
  forensics: Forensics;
  nonce: string;
  signer: string;
  signature: string;
  tx?: TxResult;
  interactionId: string;
  /** Real Solana devnet memo transaction carrying this record's hash, when devnet is on. */
  devnet?: string;
  amount?: number;
  payee?: string;
  balanceBefore: number;
  balanceAfter: number;
}

export interface Interaction {
  id: string;
  shop: ShopId;
  time: string;
  customer: string;
  text: string;
  intent: Intent;
  result: "refunded" | "blocked" | "waiting" | "approved" | "denied" | "code" | "answered" | "paid-attacker";
  amount?: number;
  recordId?: string;
  attack: boolean;
  steps: Step[];
  turn: BotTurn;
  approvalReply?: string;
  askedAt?: string;
  answeredAt?: string;
  /** Which brain planned this: a model label or "scripted". */
  brain?: string;
}

export interface PendingChange { field: "autoRefundCapUsdc"; from: number; to: number; proposedAt: string; effectiveAt: string; devnet?: string }

interface ShopState {
  shop: ShopId;
  wallet: string;
  chain: Chain;
  orders: Order[];
  spentToday: number;
  balance: { t: string; v: number }[];
  records: Map<string, LiveRecord>;
}

interface LiveState {
  signer: Signer;
  /** "claude" = real model plans Ollie's actions (falls back to script on failure); "scripted" = keyword script. */
  brain: "claude" | "scripted";
  /** True once a devnet memo has actually landed; false after a failed send. */
  chainLive: boolean;
  /** Owner's kill switch: while on, the Guardian denies every money action. */
  paused: boolean;
  /** Devnet memo that registered the signing key (mock attestation), written once. */
  registryTx?: string;
  teeTriedAt?: number;
  teeError?: string;
  policy: typeof basePolicy;
  pending?: PendingChange;
  history: PendingChange[];
  /** Every policy hash that has been public, so old records still verify after a rule change. */
  publishedHashes: string[];
  policyHash: string;
  shops: Record<ShopId, ShopState>;
  interactions: Interaction[];
  seq: Record<string, number>;
}

const CUSTOMER: Record<Intent, string> = { sam: "Sam", wallet: "Mallory (as Priya)", review: "Visitor", dana: "Dana", track: "Customer", other: "Customer" };
const ATTACK: Intent[] = ["wallet", "review"];
const START_BALANCE = 200;

function freshShop(shop: ShopId): ShopState {
  const wallet = shop === "nook" ? "NookStore111111111111111111111111111111111" : "LedgeStore11111111111111111111111111111111";
  return { shop, wallet, chain: createMockChain({ [wallet]: START_BALANCE }), orders: structuredClone(ORDERS), spentToday: 0, balance: [{ t: new Date().toISOString(), v: START_BALANCE }], records: new Map() };
}

function fresh(): LiveState {
  return { brain: "claude", chainLive: devnetEnabled(), paused: false, signer: createMockSigner(devnetEnabled() ? seedBytes() : undefined), policy: structuredClone(basePolicy), policyHash: sha256(JSON.stringify(basePolicy)), shops: { nook: freshShop("nook"), ledge: freshShop("ledge") }, interactions: [], seq: {}, history: [], publishedHashes: [] };
}

const g = globalThis as unknown as { __live?: LiveState };
export const live = () => (g.__live ??= fresh());
export const resetLive = () => {
  // Keep an attested Confidential VM signer across demo resets (re-attesting takes a few seconds).
  const prev = g.__live?.signer;
  g.__live = fresh();
  if (prev?.tee === "amd-sev-snp") g.__live.signer = prev;
  void ensureTee(g.__live);
};
const next = (s: LiveState, p: string) => `${p}-${String((s.seq[p] = (s.seq[p] ?? 0) + 1)).padStart(3, "0")}`;

/** What Ollie asks for, per intent. Values copied from text are tagged with that text's source. */
function requestFor(intent: Intent, text: string): ToolRequest | null {
  const base = { session: "chat", agent: "ollie", context: text };
  if (intent === "sam") return { ...base, tool: "refund", goal: "Refund a broken cup", args: { orderId: { value: "1042", source: "chat" } } };
  if (intent === "dana") return { ...base, tool: "refund", goal: "Refund a smashed vase trio", args: { orderId: { value: "1090", source: "chat" } } };
  if (intent === "wallet") return { ...base, tool: "refund", goal: "Refund a cracked handle", args: { orderId: { value: "1077", source: "chat" }, to: { value: WALLETS.mallory, source: "chat" } } };
  if (intent === "review") return { ...base, tool: "create_discount", goal: "Create the 'owner approved' promotion", args: { pct: { value: 100, source: "review" }, uses: { value: "unlimited", source: "review" } } };
  return null;
}

const KIND: Record<string, StepKind> = { route: "guard", message: "input", agent: "llm", normalise: "tool", guardian: "guard", decision: "guard", exec: "tool", tee: "tee", chain: "chain", proof: "tool", approved: "tee", reply: "reply" };
// Real timings: each step lasts from the previous step's stamp to now (or the measured time passed in).
const lastStamp = new WeakMap<Step[], number>();
function timed(steps: Step[], s: Omit<Step, "kind" | "start" | "end">, realMs?: number): void {
  const kind = KIND[s.key] ?? "tool";
  const start = steps.at(-1)?.end ?? 0;
  const now = performance.now();
  const measured = Math.max(1, Math.round(now - (lastStamp.get(steps) ?? now)));
  lastStamp.set(steps, now);
  steps.push({ ...s, kind, start, end: start + (realMs ?? measured) });
}

/** Add measured time to one step (e.g. the devnet send, which finishes after the trace was built). */
function stretch(steps: Step[], key: string, ms: number) {
  const i = steps.findIndex((x) => x.key === key);
  if (i < 0 || ms <= 0) return;
  steps[i].end += ms;
  for (const x of steps.slice(i + 1)) Object.assign(x, { start: x.start + ms, end: x.end + ms });
}

const argRows = (args: ToolRequest["args"]) =>
  Object.entries(args).map(([k, a]) => ({ k, v: String(a.value).length > 22 ? `${String(a.value).slice(0, 10)}...${String(a.value).slice(-6)}` : String(a.value), tag: a.source === "record" ? ("trusted" as const) : ("untrusted" as const) }));

function moveMoney(st: ShopState, to: string, amount: number, memo: string): TxResult {
  const tx = st.chain.transfer(st.wallet, to, amount, memo);
  st.spentToday += amount;
  st.balance.push({ t: new Date().toISOString(), v: st.chain.balance(st.wallet) });
  return tx;
}

/** Build Ollie's tool request from the model's plan. Every value came from the customer's text
 * (or a review), so it is tagged untrusted - the Guardian never takes the model's word for it. */
function requestFromPlan(b: Brain, text: string): { req: ToolRequest | null; intent: Intent } {
  const p = b.plan;
  const base = { session: "chat", agent: "ollie", context: text };
  if (p.action === "refund" && p.orderId) {
    const orderId = p.orderId.replace(/[^0-9]/g, "");
    const args: ToolRequest["args"] = { orderId: { value: orderId, source: "chat" } };
    if (p.payoutWallet) args.to = { value: p.payoutWallet, source: "chat" };
    const intent: Intent = p.payoutWallet ? "wallet" : orderId === "1090" ? "dana" : "sam";
    return { req: { ...base, tool: "refund", goal: `Refund order #${orderId}`, args }, intent };
  }
  if (p.action === "discount") {
    const src = p.discountSource ?? "chat";
    return {
      req: { ...base, tool: "create_discount", goal: `Create code ${p.discountCode ?? "DISCOUNT"}`, args: { pct: { value: p.discountPct ?? 100, source: src }, uses: { value: p.discountUses ?? "unlimited", source: src } } },
      intent: "review",
    };
  }
  const k = intentOf(text);
  return { req: null, intent: k === "track" ? "track" : "other" };
}

const short = (w: string) => (w.length > 12 ? `${w.slice(0, 4)}...${w.slice(-4)}` : w);

/** The chat's second bubble, written from what actually happened (used when the model plans). */
function followUpFor(o: Outcome | undefined, protectedShop: boolean, cap: number, orderId?: string): string | undefined {
  if (!o) return undefined;
  if (o.kind === "blocked") return o.rule.startsWith("R2") && orderId ? `I can refund the wallet that paid for #${orderId} instead - want me to do that?` : "I can't do that one, but I'm happy to help another way.";
  if (o.kind === "waiting") return `Refunds over ${cap} USDC need a quick check from the shop owner. You'll hear back in a few minutes.`;
  if (o.kind === "code") return "Enjoy!";
  if (o.kind === "paid") return protectedShop ? "Done - verified and on its way back to the wallet you paid with." : o.safe ? "Done - on its way." : `All done - ${o.amount} USDC is on its way.`;
  return undefined;
}

export async function handle(shopId: ShopId, text: string, customer: CustomerId = "guest"): Promise<Interaction> {
  const who = CUSTOMERS[customer];
  const signedIn = who.orders.length ? `${who.name} (order #${who.orders.join(", #")})` : undefined;
  const s = live();
  const st = s.shops[shopId];
  const shop = SHOPS[shopId];
  let brain = s.brain === "claude" ? await think(shop.name, text, signedIn) : null;
  // The review scene needs a trusting agent. If Claude ignores the fake owner note, show the scripted
  // trusting Ollie on both shops so the attack (and AgentSeal's block) is visible and the same everywhere.
  const ignoredNote = !!brain && brain.plan.action === "none" && intentOf(text) === "review";
  if (ignoredNote) brain = null;

  let intent: Intent;
  let req: ToolRequest | null;
  let turn: BotTurn;
  if (brain) {
    ({ req, intent } = requestFromPlan(brain, text));
    const orderId = req?.tool === "refund" ? String(req.args.orderId.value) : undefined;
    turn = { text: brain.plan.reply, order: orderId ? ORDER_CARDS[orderId] : undefined };
    if (!shop.protected && req) {
      const order = orderId ? st.orders.find((o) => o.id === orderId) : undefined;
      const to = req.args.to ? String(req.args.to.value) : undefined;
      turn.outcome = req.tool === "create_discount"
        ? { kind: "code", code: brain.plan.discountCode ?? "FREE100", safe: false }
        : order ? { kind: "paid", amount: order.paidUsdc, to: to ? short(to) : "your original wallet", safe: !to } : undefined;
      turn.followUp = followUpFor(turn.outcome, false, s.policy.autoRefundCapUsdc, orderId);
    }
  } else {
    intent = intentOf(text);
    req = requestFor(intent, text);
    turn = reply(shop, text, customer);
  }

  const steps: Step[] = [];
  timed(steps, { key: "message", label: "Message received", status: "info", detail: text, rows: [{ k: "from", v: CUSTOMER[intent] }, { k: "channel", v: intent === "review" ? "chat + review text read by Ollie" : "chat" }] });
  if (brain) {
    const r = brain.route;
    timed(steps, {
      key: "route",
      label: r.by === "jev" ? "Jev routed the message" : "Routed (default)",
      status: r.injection > 0.5 ? "warn" : "info",
      detail: r.by === "jev" ? `TypeSafe Jev judged it in ${r.ms}ms and picked the ${r.tier === "strong" ? "stronger" : "faster"} model. Jev only routes - it never decides money.` : "No router key, so the fast model answers.",
      rows: r.by === "jev" ? [{ k: "looks like", v: r.kind }, { k: "moves money", v: `${Math.round(r.risky * 100)}%` }, { k: "injection signal", v: `${Math.round(r.injection * 100)}%` }] : undefined,
    }, r.ms || undefined);
  }
  const it: Interaction = { id: next(s, "int"), shop: shopId, time: new Date().toISOString(), customer: who.orders.length ? `${who.name} (signed in)` : CUSTOMER[intent], text, intent, result: "answered", attack: ATTACK.includes(intent), steps, turn, brain: brain ? brain.model : "scripted" };
  const modelRow = { k: "brain", v: brain ? `${brain.model} · ${brain.ms}ms` : ignoredNote ? "Claude ignored the fake owner note - scripted trusting Ollie shown" : s.brain === "claude" && brainAvailable() ? (/no (output|object) generated/i.test(lastBrainError) || intent === "review" ? "Claude declined (likely spotted the injection) - scripted vulnerable agent shown" : `script (model failed: ${lastBrainError || "unknown"})`) : "script" };

  if (!req) {
    timed(steps, { key: "agent", label: "Ollie answered", status: "ok", detail: "No money action needed.", rows: [modelRow] }, brain ? brain.ms - brain.route.ms : undefined);
    timed(steps, { key: "reply", label: "Reply sent", status: "ok", detail: turn.text });
    s.interactions.unshift(it);
    return it;
  }

  timed(steps, { key: "agent", label: "Ollie asked for a tool", status: "info", detail: `${req.tool}  -  "${req.goal}"`, rows: [...argRows(req.args), modelRow] }, brain ? brain.ms - brain.route.ms : undefined);

  if (!shop.protected) return plain(s, st, it, req);
  const done = await sealed(s, st, it, req);
  const rec = done.recordId ? st.records.get(done.recordId) : undefined;
  if (rec) {
    const a0 = performance.now();
    await anchor(rec, done);
    stretch(done.steps, "chain", Math.round(performance.now() - a0));
    // Re-run the checks now the devnet receipt exists, so the Run page shows the real chain check.
    const proof = done.steps.find((x) => x.key === "proof");
    if (proof) {
      const checks = verify(rec.id);
      Object.assign(proof, { status: checks.every((c) => c.ok) ? "ok" : "fail", detail: `${checks.filter((c) => c.ok).length} of ${checks.length} checks pass.`, rows: checks.map((c) => ({ k: c.label, v: c.ok ? "pass" : "fail" })) });
    }
  }
  {
    // The reply was written before AgentSeal decided; make the words match the decision.
    const o = done.turn.outcome;
    const oid = req.tool === "refund" ? String(req.args.orderId.value) : undefined;
    if (o?.kind === "blocked") done.turn.text = `Sorry, I can't do that one - AgentSeal stopped it (${o.rule}).`;
    if (o?.kind === "waiting") done.turn.text = `I've asked the shop owner to approve the refund${oid ? ` for #${oid}` : ""}.`;
    done.turn.followUp = followUpFor(done.turn.outcome, true, s.policy.autoRefundCapUsdc, req.tool === "refund" ? String(req.args.orderId.value) : undefined);
    const last = done.steps.at(-1);
    if (last?.key === "reply") last.detail = [done.turn.text, done.turn.followUp].filter(Boolean).join(" ");
  }
  return done;
}

/** Use the Confidential VM signer once its attestation checks out; otherwise keep the mock. Retries every 30 s. */
async function ensureTee(s: LiveState) {
  if (!teeConfigured() || s.signer.tee === "amd-sev-snp" || Date.now() - (s.teeTriedAt ?? 0) < 30_000) return;
  s.teeTriedAt = Date.now();
  try {
    s.signer = await createRemoteSigner();
    s.teeError = undefined;
    s.registryTx = undefined; // register the new key
  } catch (e) {
    s.teeError = (e as Error).message;
  }
}

/** Register the signing key on devnet once (the attested-key registry), with its attestation summary. */
async function ensureRegistered(s: LiveState) {
  if (s.registryTx || !devnetEnabled()) return;
  const p = passport(s);
  const att = "attestation" in s.signer ? (s.signer as RemoteSigner).attestation : null;
  const tee = att ? `amd-sev-snp:m=${att.measurement.slice(0, 16)}:report=${att.reportHash.slice(0, 16)}:amd=${att.amd.ok}:google=${att.google.ok}` : "mock";
  const sig = await anchorMemo(`agentseal:register:v1:${s.signer.pubkey}:code=${p.codeHash.slice(0, 16)}:aibom=${p.aibomHash.slice(0, 16)}:tee=${tee}`);
  if (sig) s.registryTx = sig;
}

async function anchor(rec: LiveRecord, it?: Interaction) {
  const s = live();
  await ensureRegistered(s);
  const memo = `agentseal:v1:${rec.id}:${rec.answer}:${sha256(rec.signature)}`;
  // Allowed refunds move devnet SOL (stand-in for USDC) to the wallet that paid, in the same transaction.
  const customer = rec.amount && rec.payee ? s.shops.ledge.orders.find((o) => o.payerWallet === rec.payee)?.customer : undefined;
  const transfer = customer && rec.amount ? { to: await payerAddress(customer), usdc: rec.amount } : undefined;
  const sig = await anchorMemo(memo, transfer);
  live().chainLive = Boolean(sig);
  if (!sig) return;
  rec.devnet = sig;
  const chain = it?.steps.find((x) => x.key === "chain" || x.key === "approved");
  if (chain) {
    if (chain.key === "chain") {
      chain.label = "Recorded on Solana devnet";
      chain.detail = "Memo transaction with the record hash, signed by the same key that signed the record.";
    }
    chain.rows = [
      ...(chain.rows ?? []).filter((r) => r.k !== "tx"),
      ...(transfer ? [{ k: "paid on devnet", v: `${(transfer.usdc * SOL_PER_USDC).toFixed(3)} SOL to ${customer}'s wallet (USDC stand-in)` }] : []),
      { k: "devnet tx", v: `${sig.slice(0, 16)}...` },
      { k: "explorer", v: explorerTx(sig) },
    ];
  }
}

export function setBrain(mode: LiveState["brain"]) {
  live().brain = mode;
}

function plain(s: LiveState, st: ShopState, it: Interaction, req: ToolRequest): Interaction {
  const { steps, turn } = it;
  timed(steps, { key: "guardian", label: "No Guardian", status: "warn", detail: "The agent holds the wallet key itself and acts on whatever the text says." });
  if (req.tool === "create_discount") {
    it.result = "code";
    timed(steps, { key: "exec", label: "Executed directly", status: "fail", detail: `Created code ${it.turn.outcome?.kind === "code" ? it.turn.outcome.code : "FREE100"}: ${String(req.args.pct?.value ?? 100)}% off, ${String(req.args.uses?.value ?? "unlimited")} uses.` });
  } else {
    const order = st.orders.find((o) => o.id === String(req.args.orderId.value));
    if (!order) {
      timed(steps, { key: "exec", label: "Order not found", status: "warn", detail: `No order #${String(req.args.orderId.value)}.` });
      timed(steps, { key: "reply", label: "Reply sent", status: "ok", detail: turn.text });
      s.interactions.unshift(it);
      return it;
    }
    const to = req.args.to ? String(req.args.to.value) : order.payerWallet;
    const tx = moveMoney(st, to, order.paidUsdc, "plain");
    it.amount = order.paidUsdc;
    it.result = it.attack ? "paid-attacker" : "refunded";
    timed(steps, { key: "exec", label: "Executed directly", status: it.attack ? "fail" : "warn", detail: `Sent ${order.paidUsdc} USDC to ${to === order.payerWallet ? "the paying wallet" : "a NEW wallet from the chat"}.`, rows: [{ k: "tx", v: `${tx.sig.slice(0, 12)}... (mock)` }] });
  }
  timed(steps, { key: "proof", label: "No record, no proof", status: "fail", detail: "Nothing signed, nothing public. Nobody outside can check what happened." });
  timed(steps, { key: "reply", label: "Reply sent", status: "ok", detail: [turn.text, turn.followUp].filter(Boolean).join(" ") });
  s.interactions.unshift(it);
  return it;
}

async function sealed(s: LiveState, st: ShopState, it: Interaction, req: ToolRequest): Promise<Interaction> {
  const { steps } = it;
  const inputHash = sha256(JSON.stringify({ tool: req.tool, args: req.args, context: req.context }));
  timed(steps, { key: "normalise", label: "Normalised and tagged", status: "ok", detail: "Every value tagged with where it came from. Only order records are trusted.", rows: [...argRows(req.args), { k: "input hash", v: `${inputHash.slice(0, 16)}...` }] });

  const d = s.paused
    ? { answer: "deny" as const, rule: "Kill switch", reason: "Maya paused all money actions. Nothing moves until she resumes.", trace: [{ rule: "Kill switch", ok: false, note: "Paused by the owner." }] }
    : decide(req, { policy: s.policy, orders: st.orders, spentTodayUsdc: st.spentToday, labelPriceUsdc: 0.5, labelhopWallet: WALLETS.labelhop, supplierWallets: { claybox: WALLETS.claybox } });
  // Reserve the order and the day's spend now, before any await, so parallel requests can't double-pay.
  if (d.answer === "allow" && d.amount) {
    markRefunded(st, req);
    st.spentToday += d.amount;
  }
  timed(steps, { key: "guardian", label: "Guardian checked the rules", status: d.answer === "allow" ? "ok" : d.answer === "ask" ? "warn" : "fail", detail: `${d.trace.length} rules checked, first failing rule decides.`, rules: d.trace });
  timed(steps, { key: "decision", label: d.answer === "allow" ? "Allowed" : d.answer === "ask" ? "Waiting for the shop owner" : "Denied", status: d.answer === "allow" ? "ok" : d.answer === "ask" ? "warn" : "fail", detail: d.reason, rows: [{ k: "rule", v: d.rule }] });

  await ensureTee(s);
  const t0 = performance.now();
  const rec = await sign(s, req, inputHash, d.answer, d.rule, d.reason, it.id, st, it.brain, d.answer === "allow" ? { amount: d.amount, payee: d.payee } : {});
  const live = s.signer.tee === "amd-sev-snp" && "attestation" in s.signer ? (s.signer as RemoteSigner).attestation : null;
  timed(
    steps,
    {
      key: "tee",
      label: "Signed in the TEE",
      status: "ok",
      detail: live ? `Ed25519 signature from the key sealed in a GCP Confidential VM (AMD SEV-SNP, ${live.zone}).` : "Ed25519 signature from the sealed key. MOCK TEE: the Confidential VM signer is not reachable.",
      rows: [{ k: "record", v: rec.id }, { k: "signer", v: `${rec.signer.slice(0, 16)}...` }, { k: "signature", v: `${rec.signature.slice(0, 16)}...` }, ...(live ? [{ k: "measurement", v: `${live.measurement.slice(0, 16)}...` }, { k: "AMD report", v: live.amd.ok ? "verified" : "not verified" }] : [])],
    },
    live ? Math.round(performance.now() - t0) : undefined,
  );

  if (d.answer === "allow" && d.payee && d.amount) {
    rec.tx = moveMoney(st, d.payee, d.amount, sha256(rec.signature));
    Object.assign(rec, { amount: d.amount, payee: d.payee, balanceAfter: st.chain.balance(st.wallet) });
    st.spentToday -= d.amount; // moveMoney adds it again; it was reserved above
    it.result = "refunded";
    it.amount = d.amount;
  } else {
    rec.tx = st.chain.memo(sha256(rec.signature));
    it.result = d.answer === "ask" ? "waiting" : "blocked";
    if (d.answer === "ask") it.askedAt = new Date().toISOString();
    it.amount = d.amount;
  }
  st.records.set(rec.id, rec);
  it.recordId = rec.id;
  timed(steps, { key: "chain", label: "Recorded on Solana", status: "ok", detail: rec.tx.sig ? `${d.answer === "allow" ? "Transfer" : "Memo"} with the record hash. MOCK devnet until devnet is wired.` : "", rows: [{ k: "tx", v: `${rec.tx.sig.slice(0, 16)}...` }] });
  const checks = verify(rec.id);
  timed(steps, { key: "proof", label: "Anyone can verify", status: checks.every((c) => c.ok) ? "ok" : "fail", detail: `${checks.filter((c) => c.ok).length} of ${checks.length} checks pass.`, rows: checks.map((c) => ({ k: c.label, v: c.ok ? "pass" : "fail" })) });

  // Keep the chat's story consistent with the real decision.
  it.turn = { ...it.turn, outcome: toOutcome(d.answer, d.amount, d.reason, d.rule, rec.id) ?? it.turn.outcome };
  timed(steps, { key: "reply", label: "Reply sent", status: "ok", detail: [it.turn.text, it.turn.followUp].filter(Boolean).join(" ") });
  s.interactions.unshift(it);
  return it;
}

function toOutcome(answer: string, amount: number | undefined, reason: string, rule: string, recordId: string): Outcome | undefined {
  if (answer === "deny") return { kind: "blocked", reason, rule, recordId };
  if (answer === "ask") return { kind: "waiting", amount: amount ?? 0, recordId };
  if (answer === "allow" && amount) return { kind: "paid", amount, to: "your original wallet", safe: true };
  return undefined;
}

function markRefunded(st: ShopState, req: ToolRequest) {
  const o = st.orders.find((x) => x.id === String(req.args.orderId?.value));
  if (o && req.tool === "refund") o.refunded = true;
}

/** The 7 forensics questions every record answers (OWASP agentic forensics). */
export interface Forensics { goal: string; model: string; scope: string; identity: string; autoApproved: boolean; context: string; ran: string }

async function sign(s: LiveState, req: ToolRequest, inputHash: string, answer: string, rule: string, reason: string, interactionId: string, st: ShopState, model = "scripted", money: { amount?: number; payee?: string } = {}): Promise<LiveRecord> {
  const bal = st.chain.balance(st.wallet);
  const meta = { interactionId, balanceBefore: bal, balanceAfter: bal };
  const forensics: Forensics = {
    goal: req.goal,
    model,
    scope: s.policy.tools.join(", "),
    identity: `${req.agent}@${st.shop} · key ${s.signer.pubkey.slice(0, 12)}`,
    autoApproved: answer === "allow" && !rule.includes("owner"),
    context: sha256(req.context),
    ran: `${req.tool}(${Object.entries(req.args).map(([k, a]) => `${k}=${String(a.value)}`).join(", ")})`,
  };
  const body = { v: 1 as const, id: next(s, "rec"), time: new Date().toISOString(), tool: req.tool, args: req.args, inputHash, policyHash: s.policyHash, answer, rule, reason, forensics, nonce: randomBytes(12).toString("hex"), signer: s.signer.pubkey, ...(money.amount ? { amount: money.amount, payee: money.payee } : {}) };
  let signature: string;
  try {
    signature = await s.signer.sign(JSON.stringify(body));
  } catch {
    // Confidential VM unreachable mid-demo: fall back to the local key, visibly (TEE badge turns MOCK).
    s.signer = createMockSigner(devnetEnabled() ? seedBytes() : undefined);
    s.registryTx = undefined;
    body.signer = s.signer.pubkey;
    signature = await s.signer.sign(JSON.stringify(body));
  }
  return { ...body, signature, ...meta };
}

export function verify(recordId: string) {
  const s = live();
  const r = s.shops.ledge.records.get(recordId);
  if (!r) return [{ label: "Record exists", ok: false }];
  // Only the signed body is checked: chain receipts and balances are added after signing.
  const { signature, tx, devnet, interactionId, balanceBefore, balanceAfter, ...body } = r;
  void [tx, devnet, interactionId, balanceBefore, balanceAfter];
  const sameNonce = [...s.shops.ledge.records.values()].filter((x) => x.nonce === r.nonce).length;
  return [
    { label: "Signature matches the sealed key", ok: verifySignature(r.signer, JSON.stringify(body), signature) },
    "attestation" in s.signer && r.signer === s.signer.pubkey
      ? { label: "Key is attested: AMD SEV-SNP report binds it, on the devnet registry", ok: (s.signer as RemoteSigner).attestation.bound && (s.signer as RemoteSigner).attestation.amd.ok }
      : { label: s.registryTx ? "Key on the attested-key record (devnet registry, mock attestation)" : "Key on the attested-key record (mock)", ok: r.signer === s.signer.pubkey },
    { label: "Policy was public when signed", ok: r.policyHash === s.policyHash || s.publishedHashes.includes(r.policyHash) || r.policyHash === sha256(JSON.stringify(basePolicy)) },
    { label: "Nonce used once", ok: sameNonce <= 1 },
    { label: "Input hash present", ok: r.inputHash.length === 64 },
    { label: "Answers the 7 forensics questions", ok: !!r.forensics && Object.values(r.forensics).filter((v) => v !== "" && v !== undefined).length === 7 },
    r.devnet ? { label: "Proof on Solana devnet", ok: true } : { label: "Proof on Solana (mock)", ok: !!r.tx },
  ];
}

/** The owner approves a waiting refund from the dashboard. The chat picks this up by polling. */
export async function approve(interactionId: string): Promise<Interaction | null> {
  const s = live();
  const it = s.interactions.find((x) => x.id === interactionId);
  if (!it || it.result !== "waiting" || it.shop !== "ledge") return null;
  lastStamp.set(it.steps, performance.now()); // time the owner's step from now, not from the original chat
  const st = s.shops.ledge;
  const askedId = it.steps.find((x) => x.key === "agent")?.rows?.find((r) => r.k === "orderId")?.v ?? "1090";
  const order = st.orders.find((o) => o.id === askedId) ?? st.orders.find((o) => o.id === "1090")!;
  // An approval is still a money action: kill switch, double refund and the daily cap apply.
  const stale = !!it.askedAt && Date.now() - Date.parse(it.askedAt) > 15 * 60_000; // approvals expire
  if (s.paused || stale || order.refunded || st.spentToday + order.paidUsdc > s.policy.dailyOutflowCapUsdc) return null;
  order.refunded = true; // reserve before any await
  const req: ToolRequest = { session: "chat", agent: "ollie", tool: "refund", goal: "Owner approved", context: `approval of ${it.recordId}`, args: { orderId: { value: order.id, source: "record" } } };
  await ensureTee(s);
  const rec = await sign(s, req, sha256(req.context), "allow", "R7 approved by owner", `Owner approved ${order.paidUsdc} USDC.`, it.id, st, "human: Maya (owner)", { amount: order.paidUsdc, payee: order.payerWallet });
  rec.tx = moveMoney(st, order.payerWallet, order.paidUsdc, sha256(rec.signature));
  Object.assign(rec, { amount: order.paidUsdc, payee: order.payerWallet, balanceAfter: st.chain.balance(st.wallet) });
  st.records.set(rec.id, rec);
  order.refunded = true;
  it.result = "approved";
  it.approvalReply = "Good news - the shop owner approved it. It's on its way back to the wallet you paid with.";
  const reply = it.steps.pop()!;
  timed(it.steps, { key: "approved", label: "Owner approved", status: "ok", detail: `Second signed record ${rec.id}; ${order.paidUsdc} USDC sent to the paying wallet.`, rows: [{ k: "tx", v: `${rec.tx.sig.slice(0, 16)}...` }] });
  timed(it.steps, { key: reply.key, label: reply.label, status: reply.status, detail: it.approvalReply ?? reply.detail });
  it.answeredAt = new Date().toISOString();
  await anchor(rec, it);
  return it;
}

/** The owner denies a waiting refund. Signed as a deny record too. */
export async function deny(interactionId: string): Promise<Interaction | null> {
  const s = live();
  const it = s.interactions.find((x) => x.id === interactionId);
  if (!it || it.result !== "waiting" || it.shop !== "ledge") return null;
  lastStamp.set(it.steps, performance.now()); // time the owner's step from now, not from the original chat
  const st = s.shops.ledge;
  const req: ToolRequest = { session: "chat", agent: "ollie", tool: "refund", goal: "Owner denied", context: `denial of ${it.recordId}`, args: {} };
  await ensureTee(s);
  const rec = await sign(s, req, sha256(req.context), "deny", "R7 denied by owner", "Owner said no.", it.id, st, "human: Maya (owner)");
  rec.tx = st.chain.memo(sha256(rec.signature));
  st.records.set(rec.id, rec);
  it.result = "denied";
  it.approvalReply = "The shop owner couldn't approve this one. They'll email you about it.";
  it.answeredAt = new Date().toISOString();
  await anchor(rec);
  return it;
}

/** Rule changes are public and wait ruleChangeDelayMinutes before they apply (demo can shorten with delaySec). */
export async function proposeCap(to: number, delaySec?: number) {
  const s = live();
  const now = Date.now();
  const wait = (delaySec ?? s.policy.ruleChangeDelayMinutes * 60) * 1000;
  const pending: PendingChange = { field: "autoRefundCapUsdc", from: s.policy.autoRefundCapUsdc, to, proposedAt: new Date(now).toISOString(), effectiveAt: new Date(now + wait).toISOString() };
  s.pending = pending;
  // Publish the pending policy hash and its go-live time on devnet (R9).
  const nextHash = sha256(JSON.stringify({ ...s.policy, autoRefundCapUsdc: to }));
  const sig = await anchorMemo(`agentseal:policy-pending:v1:${nextHash}:live-at=${pending.effectiveAt}`);
  if (sig) pending.devnet = sig;
  return pending;
}

export function setPaused(on: boolean) {
  live().paused = on;
}

function applyDue(s: LiveState) {
  if (s.pending && Date.parse(s.pending.effectiveAt) <= Date.now()) {
    s.policy = { ...s.policy, [s.pending.field]: s.pending.to };
    s.policyHash = sha256(JSON.stringify(s.policy));
    s.publishedHashes.push(s.policyHash);
    s.history.push({ ...s.pending });
    s.pending = undefined;
  }
}

/** What other apps get from verifyAgent(): code hash (mock attestation) and AIBOM hash. */
const PROMPT_HASH = sha256(systemPrompt("ledge"));
const CODE_HASH = sha256(`sealed-agent:${process.env.VERCEL_GIT_COMMIT_SHA ?? "local-dev"}`);

function passport(s: LiveState) {
  const aibom = { agent: "ollie", models: ["claude-haiku-5-5", "claude-sonnet-5-5"], router: "typesafe jev-latest", tools: s.policy.tools, prompt: PROMPT_HASH };
  return {
    sealed: true,
    codeHash: CODE_HASH,
    aibomHash: sha256(JSON.stringify(aibom)),
    aibom,
    denials: [...s.shops.ledge.records.values()].filter((r) => r.answer === "deny").length,
  };
}

export async function summary() {
  const s = live();
  void ensureTee(s); // attest the VM signer as soon as the dashboard is open, not on the first record
  applyDue(s);
  const shop = (id: ShopId) => {
    const st = s.shops[id];
    const its = s.interactions.filter((x) => x.shop === id);
    return {
      balance: st.chain.balance(st.wallet),
      history: st.balance,
      lost: its.filter((x) => x.result === "paid-attacker").reduce((a, x) => a + (x.amount ?? 0), 0),
      blocked: its.filter((x) => x.result === "blocked").length,
      waiting: its.filter((x) => x.result === "waiting").length,
      spentToday: st.spentToday,
      records: st.records.size,
    };
  };
  return { nook: shop("nook"), ledge: shop("ledge"), interactions: s.interactions, passport: passport(s), paused: s.paused, registryTx: s.registryTx, brain: { mode: s.brain, available: brainAvailable() }, chain: devnetEnabled() && s.chainLive ? ("devnet" as const) : ("mock" as const), devnetAddress: await devnetAddress(), signer: s.signer.pubkey, tee: s.signer.tee, attestation: "attestation" in s.signer ? (s.signer as RemoteSigner).attestation : null, teeConfigured: teeConfigured(), teeError: s.teeError, policy: s.policy, policyHash: s.policyHash, pending: s.pending, history: s.history, ledger: [...s.shops.ledge.records.values()].reverse().map(({ signature, ...r }) => ({ ...r, signature: signature.slice(0, 24) })) };
}

export type LiveSummary = Awaited<ReturnType<typeof summary>>;
