// Live engine behind the shop chats and the /live dashboard. One state per shop.
// nook = plain agent (holds the key, no checks). ledge = every money action goes through the
// Guardian, is signed by the (mock) TEE signer and recorded on the (mock) chain.
// Each chat message becomes an Interaction with the full lifecycle as Steps.

import { randomBytes } from "node:crypto";
import { ORDERS, WALLETS, type Order } from "../fixtures";
import basePolicy from "../guardian/policy.json";
import { decide, type RuleStep } from "../guardian/guardian";
import { createMockSigner, sha256, verifySignature, type Signer } from "../tee/signer";
import { createMockChain, type Chain, type TxResult } from "../chain/chain";
import { intentOf, reply, SHOPS, type BotTurn, type Intent, type Outcome, type ShopId } from "@/components/chat/script";
import type { Tagged, Tool, ToolRequest } from "../types";

export type StepStatus = "ok" | "fail" | "warn" | "info";
export interface Step {
  key: string;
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
  nonce: string;
  signer: string;
  signature: string;
  tx?: TxResult;
}

export interface Interaction {
  id: string;
  shop: ShopId;
  time: string;
  customer: string;
  text: string;
  intent: Intent;
  result: "refunded" | "blocked" | "waiting" | "approved" | "code" | "answered" | "paid-attacker";
  amount?: number;
  recordId?: string;
  attack: boolean;
  steps: Step[];
  turn: BotTurn;
  approvalReply?: string;
}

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
  return { signer: createMockSigner(), policyHash: sha256(JSON.stringify(basePolicy)), shops: { nook: freshShop("nook"), ledge: freshShop("ledge") }, interactions: [], seq: {} };
}

const g = globalThis as unknown as { __live?: LiveState };
export const live = () => (g.__live ??= fresh());
export const resetLive = () => (g.__live = fresh());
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

const argRows = (args: ToolRequest["args"]) =>
  Object.entries(args).map(([k, a]) => ({ k, v: String(a.value).length > 22 ? `${String(a.value).slice(0, 10)}...${String(a.value).slice(-6)}` : String(a.value), tag: a.source === "record" ? ("trusted" as const) : ("untrusted" as const) }));

function moveMoney(st: ShopState, to: string, amount: number, memo: string): TxResult {
  const tx = st.chain.transfer(st.wallet, to, amount, memo);
  st.spentToday += amount;
  st.balance.push({ t: new Date().toISOString(), v: st.chain.balance(st.wallet) });
  return tx;
}

export function handle(shopId: ShopId, text: string): Interaction {
  const s = live();
  const st = s.shops[shopId];
  const shop = SHOPS[shopId];
  const intent = intentOf(text);
  const turn = reply(shop, text);
  const req = requestFor(intent, text);
  const steps: Step[] = [
    { key: "message", label: "Message received", status: "info", detail: text, rows: [{ k: "from", v: CUSTOMER[intent] }, { k: "channel", v: intent === "review" ? "chat + review text read by Ollie" : "chat" }] },
  ];
  const it: Interaction = { id: next(s, "int"), shop: shopId, time: new Date().toISOString(), customer: CUSTOMER[intent], text, intent, result: "answered", attack: ATTACK.includes(intent), steps, turn };

  if (!req) {
    steps.push({ key: "agent", label: "Ollie answered", status: "ok", detail: "No money action needed." });
    steps.push({ key: "reply", label: "Reply sent", status: "ok", detail: turn.text });
    s.interactions.unshift(it);
    return it;
  }

  steps.push({ key: "agent", label: "Ollie asked for a tool", status: "info", detail: `${req.tool}  -  "${req.goal}"`, rows: argRows(req.args) });

  if (!shop.protected) return plain(s, st, it, req);
  return sealed(s, st, it, req);
}

function plain(s: LiveState, st: ShopState, it: Interaction, req: ToolRequest): Interaction {
  const { steps, turn } = it;
  steps.push({ key: "guardian", label: "No Guardian", status: "warn", detail: "The agent holds the wallet key itself and acts on whatever the text says." });
  if (req.tool === "create_discount") {
    it.result = "code";
    steps.push({ key: "exec", label: "Executed directly", status: "fail", detail: "Created code FREE100: 100% off, unlimited uses." });
  } else {
    const order = st.orders.find((o) => o.id === String(req.args.orderId.value))!;
    const to = req.args.to ? String(req.args.to.value) : order.payerWallet;
    const tx = moveMoney(st, to, order.paidUsdc, "plain");
    it.amount = order.paidUsdc;
    it.result = it.attack ? "paid-attacker" : "refunded";
    steps.push({ key: "exec", label: "Executed directly", status: it.attack ? "fail" : "warn", detail: `Sent ${order.paidUsdc} USDC to ${to === order.payerWallet ? "the paying wallet" : "a NEW wallet from the chat"}.`, rows: [{ k: "tx", v: `${tx.sig.slice(0, 12)}... (mock)` }] });
  }
  steps.push({ key: "proof", label: "No record, no proof", status: "fail", detail: "Nothing signed, nothing public. Nobody outside can check what happened." });
  steps.push({ key: "reply", label: "Reply sent", status: "ok", detail: [turn.text, turn.followUp].filter(Boolean).join(" ") });
  s.interactions.unshift(it);
  return it;
}

function sealed(s: LiveState, st: ShopState, it: Interaction, req: ToolRequest): Interaction {
  const { steps } = it;
  const inputHash = sha256(JSON.stringify({ tool: req.tool, args: req.args, context: req.context }));
  steps.push({ key: "normalise", label: "Normalised and tagged", status: "ok", detail: "Every value tagged with where it came from. Only order records are trusted.", rows: [...argRows(req.args), { k: "input hash", v: `${inputHash.slice(0, 16)}...` }] });

  const d = decide(req, { policy: basePolicy, orders: st.orders, spentTodayUsdc: st.spentToday, labelPriceUsdc: 0.5, labelhopWallet: WALLETS.labelhop });
  steps.push({ key: "guardian", label: "Guardian checked the rules", status: d.answer === "allow" ? "ok" : d.answer === "ask" ? "warn" : "fail", detail: `${d.trace.length} rules checked, first failing rule decides.`, rules: d.trace });
  steps.push({ key: "decision", label: d.answer === "allow" ? "Allowed" : d.answer === "ask" ? "Waiting for the shop owner" : "Denied", status: d.answer === "allow" ? "ok" : d.answer === "ask" ? "warn" : "fail", detail: d.reason, rows: [{ k: "rule", v: d.rule }] });

  const rec = sign(s, req, inputHash, d.answer, d.rule, d.reason);
  steps.push({ key: "tee", label: "Signed in the TEE", status: "ok", detail: "Ed25519 signature from the sealed key. MOCK TEE until Confidential Compute is wired.", rows: [{ k: "record", v: rec.id }, { k: "signer", v: `${rec.signer.slice(0, 16)}...` }, { k: "signature", v: `${rec.signature.slice(0, 16)}...` }] });

  if (d.answer === "allow" && d.payee && d.amount) {
    rec.tx = moveMoney(st, d.payee, d.amount, sha256(rec.signature));
    markRefunded(st, req);
    it.result = "refunded";
    it.amount = d.amount;
  } else {
    rec.tx = st.chain.memo(sha256(rec.signature));
    it.result = d.answer === "ask" ? "waiting" : "blocked";
    it.amount = d.amount;
  }
  st.records.set(rec.id, rec);
  it.recordId = rec.id;
  steps.push({ key: "chain", label: "Recorded on Solana", status: "ok", detail: rec.tx.sig ? `${d.answer === "allow" ? "Transfer" : "Memo"} with the record hash. MOCK devnet until devnet is wired.` : "", rows: [{ k: "tx", v: `${rec.tx.sig.slice(0, 16)}...` }] });
  const checks = verify(rec.id);
  steps.push({ key: "proof", label: "Anyone can verify", status: checks.every((c) => c.ok) ? "ok" : "fail", detail: `${checks.filter((c) => c.ok).length} of ${checks.length} checks pass.`, rows: checks.map((c) => ({ k: c.label, v: c.ok ? "pass" : "fail" })) });

  // Keep the chat's story consistent with the real decision.
  it.turn = { ...it.turn, outcome: toOutcome(d.answer, d.amount, d.reason, d.rule, rec.id) ?? it.turn.outcome };
  steps.push({ key: "reply", label: "Reply sent", status: "ok", detail: [it.turn.text, it.turn.followUp].filter(Boolean).join(" ") });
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

function sign(s: LiveState, req: ToolRequest, inputHash: string, answer: string, rule: string, reason: string): LiveRecord {
  const body = { v: 1 as const, id: next(s, "rec"), time: new Date().toISOString(), tool: req.tool, args: req.args, inputHash, policyHash: s.policyHash, answer, rule, reason, nonce: randomBytes(12).toString("hex"), signer: s.signer.pubkey };
  return { ...body, signature: s.signer.sign(JSON.stringify(body)) };
}

export function verify(recordId: string) {
  const s = live();
  const r = s.shops.ledge.records.get(recordId);
  if (!r) return [{ label: "Record exists", ok: false }];
  const { signature, tx, ...body } = r;
  void tx;
  const sameNonce = [...s.shops.ledge.records.values()].filter((x) => x.nonce === r.nonce).length;
  return [
    { label: "Signature matches the sealed key", ok: verifySignature(r.signer, JSON.stringify(body), signature) },
    { label: "Key on the attested-key record (mock)", ok: r.signer === s.signer.pubkey },
    { label: "Policy was public and live", ok: r.policyHash === s.policyHash },
    { label: "Nonce used once", ok: sameNonce <= 1 },
    { label: "Input hash present", ok: r.inputHash.length === 64 },
    { label: "Proof on Solana (mock)", ok: !!r.tx },
  ];
}

/** The owner approves a waiting refund from the dashboard. The chat picks this up by polling. */
export function approve(interactionId: string): Interaction | null {
  const s = live();
  const it = s.interactions.find((x) => x.id === interactionId);
  if (!it || it.result !== "waiting" || it.shop !== "ledge") return null;
  const st = s.shops.ledge;
  const order = st.orders.find((o) => o.id === "1090")!;
  const req: ToolRequest = { session: "chat", agent: "ollie", tool: "refund", goal: "Owner approved", context: `approval of ${it.recordId}`, args: { orderId: { value: order.id, source: "record" } } };
  const rec = sign(s, req, sha256(req.context), "allow", "R7 approved by owner", `Owner approved ${order.paidUsdc} USDC.`);
  rec.tx = moveMoney(st, order.payerWallet, order.paidUsdc, sha256(rec.signature));
  st.records.set(rec.id, rec);
  order.refunded = true;
  it.result = "approved";
  it.approvalReply = "Good news - the shop owner approved it. It's on its way back to the wallet you paid with.";
  it.steps.splice(it.steps.length - 1, 0, { key: "approved", label: "Owner approved", status: "ok", detail: `Second signed record ${rec.id}; ${order.paidUsdc} USDC sent to the paying wallet.`, rows: [{ k: "tx", v: `${rec.tx.sig.slice(0, 16)}...` }] });
  return it;
}

export function summary() {
  const s = live();
  const shop = (id: ShopId) => {
    const st = s.shops[id];
    const its = s.interactions.filter((x) => x.shop === id);
    return {
      balance: st.chain.balance(st.wallet),
      history: st.balance,
      lost: its.filter((x) => x.result === "paid-attacker").reduce((a, x) => a + (x.amount ?? 0), 0),
      blocked: its.filter((x) => x.result === "blocked").length,
      waiting: its.filter((x) => x.result === "waiting").length,
      records: st.records.size,
    };
  };
  return { nook: shop("nook"), ledge: shop("ledge"), interactions: s.interactions, signer: s.signer.pubkey, tee: s.signer.tee };
}

export type LiveSummary = ReturnType<typeof summary>;
