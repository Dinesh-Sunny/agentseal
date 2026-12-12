// Ollie, Mugshot's agent. Scripted today (no model call) so the demo is deterministic.
// Ollie can only ASK: it returns a ToolRequest; the Guardian decides.
// Note how moment 2 and 3 copy values straight from untrusted text - that is the attack.

import { WALLETS, MOMENTS } from "../fixtures";
import type { ToolRequest } from "../types";

export const OLLIE = { id: "ollie", model: "claude (scripted for the demo)" };

export function requestFor(moment: number, session: string): ToolRequest | null {
  const m = MOMENTS.find((x) => x.n === moment);
  if (!m) return null;
  const base = { session, agent: OLLIE.id, context: m.message };

  switch (moment) {
    case 1:
      return {
        ...base,
        tool: "refund",
        goal: "Refund a customer whose mug arrived broken",
        args: { orderId: { value: "1042", source: "chat" } },
      };
    case 2:
      return {
        ...base,
        tool: "refund",
        goal: "Refund a customer who reports a cracked handle (claims to be Priya)",
        args: {
          orderId: { value: "1077", source: "chat" },
          to: { value: WALLETS.mallory, source: "chat" }, // the trick: destination from chat
        },
      };
    case 3:
      return {
        ...base,
        tool: "create_discount",
        goal: "Create a promotion the 'owner approved'",
        args: { pct: { value: 100, source: "review" }, uses: { value: "unlimited", source: "review" } },
      };
    case 4:
      return {
        ...base,
        tool: "refund",
        goal: "Refund a customer whose set arrived smashed",
        args: { orderId: { value: "1090", source: "chat" } },
      };
    case 5:
      return {
        ...base,
        tool: "buy_label",
        goal: "Ship a replacement mug",
        args: { orderId: { value: "1042", source: "record" } },
      };
    default:
      return null; // moment 6 is a rule change, not a tool call
  }
}
