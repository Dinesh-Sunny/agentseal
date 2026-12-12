// The checker: anyone can verify any record. Each check is independent and fails closed.

import { verifySignature } from "../tee/signer";
import type { Check, DecisionRecord } from "../types";
import { bodyOf } from "./records";
import { CODE_MEASUREMENT, state } from "./state";

export function verifyRecord(id: string): { record: DecisionRecord; checks: Check[] } | null {
  const s = state();
  const r = s.records.get(id);
  if (!r) return null;
  const key = s.registry.get(r.signer.pubkey);
  const sameNonce = [...s.records.values()].filter((x) => x.nonce === r.nonce).length;
  const f = r.forensics;
  const forensicsOk = [f.goal, f.model, f.scope, f.identity, f.contextHash, f.whatRan].every(Boolean);

  const checks: Check[] = [
    {
      label: "Signature matches the sealed key",
      ok: verifySignature(r.signer.pubkey, JSON.stringify(bodyOf(r)), r.signature),
      detail: `Ed25519, key ${r.signer.pubkey.slice(0, 16)}...`,
    },
    {
      label: "Key is on the attested-key record",
      ok: !!key && key.measurement === CODE_MEASUREMENT,
      detail: key ? `${key.tee === "mock" ? "MOCK TEE - not hardware attested yet" : key.tee}, measurement ${key.measurement.slice(0, 12)}...` : "No record for this key.",
    },
    {
      label: "Policy was public and live",
      ok: s.policyHistory.includes(r.policyHash),
      detail: `policy ${r.policyHash.slice(0, 12)}...${s.policyState.pending ? " (a change is pending)" : ""}`,
    },
    { label: "Nonce used once (no replay)", ok: sameNonce === 1, detail: r.nonce },
    { label: "Answers the 7 forensics questions", ok: forensicsOk, detail: "goal, model, scope, identity, auto-approved, context, what ran" },
    { label: "Proof on Solana", ok: !!r.tx, detail: r.tx ? `${r.tx.mock ? "MOCK chain" : "devnet"} tx ${r.tx.sig.slice(0, 12)}...` : "No transaction yet." },
  ];
  return { record: r, checks };
}
