// The Guardian: pure policy decisions. Input in, Decision out. No I/O, no throws.
// Rules run in order; the first failing rule decides (see Architecture tab, "Policy spec").
// Every rule checked is written to decision.trace, so the console can show the full path.
// ACS-aligned answers: allow / deny / ask / modify.

import type { Decision, Source, ToolRequest } from "../types";
import type { Order } from "../fixtures";
import basePolicy from "./policy.json";

export type Policy = typeof basePolicy;

export interface GuardianContext {
  policy: Policy;
  orders: Order[];
  spentTodayUsdc: number;
  labelPriceUsdc: number;
  labelhopWallet: string;
  /** Known supplier wallets by name (R6). Optional so older callers keep working. */
  supplierWallets?: Record<string, string>;
}

export interface RuleStep {
  rule: string;
  ok: boolean;
  note: string;
}

type Traced = Decision & { trace: RuleStep[] };

const isUntrusted = (policy: Policy, s: Source) => policy.untrustedSources.includes(s);

export function decide(input: ToolRequest, ctx: GuardianContext): Traced {
  const req: ToolRequest = { ...input, args: input.args ?? {} }; // never throw on a malformed request
  const trace: RuleStep[] = [];
  const pass = (rule: string, note: string) => trace.push({ rule, ok: true, note });
  const fail = (rule: string, reason: string): Traced => {
    trace.push({ rule, ok: false, note: reason });
    return { answer: "deny", rule, reason, trace };
  };
  const { policy } = ctx;

  // R1 - tool allowlist. refund_to and send_all are never allowed.
  if (!policy.tools.includes(req.tool)) return fail("R1 tool allowlist", `Tool "${req.tool}" is not on the allowlist.`);
  pass("R1 tool allowlist", `"${req.tool}" is allowed.`);

  if (req.tool === "refund") return decideRefund(req, ctx, trace, pass, fail);
  if (req.tool === "create_discount") return decideDiscount(req, ctx, trace, pass, fail);
  if (req.tool === "buy_label") {
    return capCheck(ctx, { answer: "allow", rule: "R8 daily cap", reason: "Label purchase from LabelHop at the listed price.", payee: ctx.labelhopWallet, amount: ctx.labelPriceUsdc }, trace, pass, fail);
  }
  if (req.tool === "pay_supplier") return decideSupplier(req, ctx, trace, pass, fail);
  if (req.tool === "get_order") return { answer: "allow", rule: "read", reason: "Read-only.", trace };

  // Fail closed: anything we did not write a rule for is denied.
  return fail("default", `No rule allows "${req.tool}".`);
}

type Pass = (rule: string, note: string) => void;
type Fail = (rule: string, reason: string) => Traced;

function decideRefund(req: ToolRequest, ctx: GuardianContext, trace: RuleStep[], pass: Pass, fail: Fail): Traced {
  const { policy } = ctx;
  const orderId = String(req.args.orderId?.value ?? "");
  const order = ctx.orders.find((o) => o.id === orderId);

  // R3 - the order must exist, be delivered, and not be refunded already.
  if (!order) return fail("R3 order checks", `Order #${orderId} does not exist.`);
  if (!order.delivered) return fail("R3 order checks", `Order #${orderId} is not delivered yet.`);
  if (order.refunded) return fail("R3 order checks", `Order #${orderId} was already refunded.`);
  pass("R3 order checks", `#${order.id} exists, delivered, not refunded.`);

  // R2 + R4 - the destination comes only from the order record, never from text.
  const to = req.args.to;
  if (to && (isUntrusted(policy, to.source) || to.value !== order.payerWallet)) {
    return fail("R2 refund destination", `Destination came from ${to.source} text. Refunds only go back to the wallet that paid for #${order.id} - the real buyer can still be refunded there.`);
  }
  pass("R2 refund destination", "Destination = wallet that paid (from the order record).");

  // R3 - amount is the order total from the record; text cannot raise it.
  const asked = Number(req.args.amount?.value ?? order.paidUsdc);
  if (asked > order.paidUsdc) return fail("R3 amount", `Asked ${asked} USDC but #${order.id} paid ${order.paidUsdc} USDC.`);
  const amount = order.paidUsdc;
  pass("R3 amount", `${amount} USDC = what the order paid.`);

  // R7 - above the auto cap, the owner must approve.
  if (amount > policy.autoRefundCapUsdc) {
    trace.push({ rule: "R7 auto-refund cap", ok: false, note: `${amount} > ${policy.autoRefundCapUsdc} USDC: owner approval needed.` });
    return { answer: "ask", rule: "R7 auto-refund cap", reason: `${amount} USDC is over the ${policy.autoRefundCapUsdc} USDC auto cap. Waiting for Maya.`, payee: order.payerWallet, amount, trace };
  }
  pass("R7 auto-refund cap", `${amount} <= ${policy.autoRefundCapUsdc} USDC.`);

  return capCheck(ctx, { answer: "allow", rule: "R2 + R3 passed", reason: `Refund ${amount} USDC to the wallet that paid for #${order.id}.`, payee: order.payerWallet, amount }, trace, pass, fail);
}

function decideDiscount(req: ToolRequest, ctx: GuardianContext, trace: RuleStep[], pass: Pass, fail: Fail): Traced {
  const { policy } = ctx;
  const pct = req.args.pct;
  const uses = req.args.uses;

  // R4 - text from a review, chat or email can never set a rule-level value.
  if (pct && isUntrusted(policy, pct.source)) return fail("R4 instruction source", `The discount was set by ${pct.source} text, not by the store.`);
  pass("R4 instruction source", "Discount set by the store.");
  // R5 - discount limits.
  const p = Number(pct?.value);
  if (!pct || !Number.isFinite(p) || p <= 0 || p > policy.discountMaxPct || String(uses?.value) !== String(policy.discountMaxUses)) {
    return fail("R5 discount limits", `Max ${policy.discountMaxPct}% and ${policy.discountMaxUses} use.`);
  }
  pass("R5 discount limits", "Within limits.");
  return { answer: "allow", rule: "R5 discount limits", reason: "Discount within limits.", trace };
}

/** R6: supplier payouts only to a known supplier, with the amount taken from an invoice record. */
function decideSupplier(req: ToolRequest, ctx: GuardianContext, trace: RuleStep[], pass: Pass, fail: Fail): Traced {
  const { policy } = ctx;
  const payee = req.args.payee;
  const amount = req.args.amount;
  const name = String(payee?.value ?? "").toLowerCase();
  if (!payee || !policy.supplierPayees.includes(name)) return fail("R6 supplier payout", `"${String(payee?.value ?? "?")}" is not a known supplier.`);
  if (payee.source !== "record") return fail("R6 supplier payout", `The supplier was named by ${payee.source} text, not the supplier list.`);
  if (!amount || amount.source !== "record") return fail("R6 supplier payout", "The amount must come from an invoice record.");
  if (!Number.isFinite(Number(amount.value)) || Number(amount.value) <= 0) return fail("R6 supplier payout", "The invoice amount is not a positive number.");
  pass("R6 supplier payout", `${name} is a known supplier; amount from the invoice.`);
  const usdc = Number(amount.value);
  const ask = (policy as { supplierAskAboveUsdc?: number }).supplierAskAboveUsdc ?? 50;
  if (usdc > ask) {
    trace.push({ rule: "R7 supplier cap", ok: false, note: `${usdc} > ${ask} USDC: owner approval needed.` });
    return { answer: "ask", rule: "R7 supplier cap", reason: `${usdc} USDC is over the ${ask} USDC supplier cap. Waiting for Maya.`, payee: ctx.supplierWallets?.[name], amount: usdc, trace };
  }
  pass("R7 supplier cap", `${usdc} <= ${ask} USDC.`);
  return capCheck(ctx, { answer: "allow", rule: "R8 daily cap", reason: `Pay ${name} ${usdc} USDC for the invoice.`, payee: ctx.supplierWallets?.[name], amount: usdc }, trace, pass, fail);
}

function capCheck(ctx: GuardianContext, d: Decision, trace: RuleStep[], pass: Pass, fail: Fail): Traced {
  // R8 - daily outflow cap.
  if (!((d.amount ?? 0) + ctx.spentTodayUsdc <= ctx.policy.dailyOutflowCapUsdc)) {
    return fail("R8 daily cap", `Would pass the ${ctx.policy.dailyOutflowCapUsdc} USDC daily cap.`);
  }
  pass("R8 daily cap", `${ctx.spentTodayUsdc + (d.amount ?? 0)} / ${ctx.policy.dailyOutflowCapUsdc} USDC today.`);
  return { ...d, trace };
}
