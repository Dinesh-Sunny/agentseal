// Agent Passport: what any app (LabelHop) checks before serving an agent.

import type { PassportResult } from "../types";
import { CODE_MEASUREMENT, state } from "../engine/state";

export function verifyAgent(agent: string): PassportResult {
  const s = state();
  if (agent !== "ollie") {
    // A plain agent has an ordinary key in its own config: nothing to check.
    return { agent, sealed: false, codeHash: "-", policyHash: "-", records: 0, denials: 0, served: false, reason: "Unverified agent: no sealed key on record." };
  }
  const key = s.registry.get(s.signer.pubkey);
  const records = [...s.records.values()];
  const sealed = !!key && key.measurement === CODE_MEASUREMENT;
  return {
    agent,
    sealed,
    codeHash: key?.measurement ?? "-",
    policyHash: s.policyState.liveHash,
    records: records.length,
    denials: records.filter((r) => r.decision.answer === "deny").length,
    served: sealed,
    reason: sealed ? `Sealed key on record (${key!.tee}), approved code, current public policy.` : "Key not on record.",
  };
}
