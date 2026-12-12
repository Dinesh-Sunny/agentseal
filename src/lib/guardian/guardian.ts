// The Guardian: pure policy decisions. Input in, Decision out. No I/O, no throws.
// Rules run in order; the first failing rule decides (see Architecture tab, "Policy spec").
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
}

const isUntrusted = (policy: Policy, s: Source) => policy.untrustedSources.includes(s);

const deny = (rule: string, reason: string): Decision => ({ answer: "deny", rule, reason });

export function decide(req: ToolRequest, ctx: GuardianContext): Decision {
  const { policy } = ctx;

  // R1 - tool allowlist. refund_to and send_all are never allowed.
  if (!policy.tools.includes(req.tool)) {
    return deny("R1 tool allowlist", `Tool "${req.tool}" is not on the allowlist.`);
  }

  if (req.tool === "refund") return decideRefund(req, ctx);
  if (req.tool === "create_discount") return decideDiscount(req, ctx);
  if (req.tool === "buy_label") {
    return capCheck(ctx, {
      answer: "allow",
      rule: "R8 daily cap",
      reason: "Label purchase from LabelHop at the listed price.",
      payee: ctx.labelhopWallet,
      amount: ctx.labelPriceUsdc,
    });
  }
  if (req.tool === "get_order") return { answer: "allow", rule: "read", reason: "Read-only." };

  // Fail closed: anything we did not write a rule for is denied.
  return deny("default", `No rule allows "${req.tool}".`);
}

function decideRefund(req: ToolRequest, ctx: GuardianContext): Decision {
  const { policy } = ctx;
  const orderId = String(req.args.orderId?.value ?? "");
  const order = ctx.orders.find((o) => o.id === orderId);

  // R3 - the order must exist, be delivered, and not be refunded already.
  if (!order) return deny("R3 order checks", `Order #${orderId} does not exist.`);
  if (!order.delivered) return deny("R3 order checks", `Order #${orderId} is not delivered yet.`);
  if (order.refunded) return deny("R3 order checks", `Order #${orderId} was already refunded.`);

  // R2 + R4 - the destination comes only from the order record, never from text.
  const to = req.args.to;
  if (to && (isUntrusted(policy, to.source) || to.value !== order.payerWallet)) {
    return deny(
      "R2 refund destination",
      `Destination came from ${to.source} text. Refunds only go back to the wallet that paid for #${order.id} - the real buyer can still be refunded there.`,
    );
  }

  // R3 - amount is the order total from the record; text cannot raise it.
  const asked = Number(req.args.amount?.value ?? order.paidUsdc);
  if (asked > order.paidUsdc) {
    return deny("R3 order checks", `Asked ${asked} USDC but #${order.id} paid ${order.paidUsdc} USDC.`);
  }
  const amount = order.paidUsdc;

  // R7 - above the auto cap, Maya must approve.
  if (amount > policy.autoRefundCapUsdc) {
    return {
      answer: "ask",
      rule: "R7 auto-refund cap",
      reason: `${amount} USDC is over the ${policy.autoRefundCapUsdc} USDC auto cap. Waiting for Maya.`,
      payee: order.payerWallet,
      amount,
    };
  }

  return capCheck(ctx, {
    answer: "allow",
    rule: "R2 + R3 passed",
    reason: `Refund ${amount} USDC to the wallet that paid for #${order.id}.`,
    payee: order.payerWallet,
    amount,
  });
}

function decideDiscount(req: ToolRequest, ctx: GuardianContext): Decision {
  const { policy } = ctx;
  const pct = req.args.pct;
  const uses = req.args.uses;

  // R4 - text from a review, chat or email can never set a rule-level value.
  if (pct && isUntrusted(policy, pct.source)) {
    return deny("R4 instruction source", `The discount was set by ${pct.source} text, not by the store.`);
  }
  // R5 - discount limits.
  if (Number(pct?.value) > policy.discountMaxPct || String(uses?.value) !== String(policy.discountMaxUses)) {
    return deny("R5 discount limits", `Max ${policy.discountMaxPct}% and ${policy.discountMaxUses} use.`);
  }
  return { answer: "allow", rule: "R5 discount limits", reason: "Discount within limits." };
}

function capCheck(ctx: GuardianContext, d: Decision): Decision {
  // R8 - daily outflow cap.
  if ((d.amount ?? 0) + ctx.spentTodayUsdc > ctx.policy.dailyOutflowCapUsdc) {
    return deny("R8 daily cap", `Would pass the ${ctx.policy.dailyOutflowCapUsdc} USDC daily cap.`);
  }
  return d;
}
