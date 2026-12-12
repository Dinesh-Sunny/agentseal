// Build, sign and store DecisionRecords. Signed fields = everything except signature, tx, status.

import { randomBytes } from "node:crypto";
import { sha256 } from "../tee/signer";
import type { Decision, DecisionRecord, ToolRequest } from "../types";
import { OLLIE } from "../agent/ollie";
import { nextId, type DemoState } from "./state";

export type SignedBody = Omit<DecisionRecord, "signature" | "tx" | "status">;

export const bodyOf = (r: DecisionRecord): SignedBody => {
  const { signature, tx, status, ...body } = r;
  void signature; void tx; void status; // excluded from what gets signed
  return body;
};

export const recordHash = (r: DecisionRecord) => sha256(JSON.stringify(bodyOf(r)));

export function makeRecord(s: DemoState, req: ToolRequest, decision: Decision, autoApproved: boolean): DecisionRecord {
  const body: SignedBody = {
    v: 1,
    id: nextId(s, "rec"),
    time: new Date().toISOString(),
    session: req.session,
    agent: req.agent,
    tool: req.tool,
    args: req.args,
    inputHash: sha256(JSON.stringify({ tool: req.tool, args: req.args, context: req.context })),
    policyHash: s.policyState.liveHash,
    decision,
    nonce: randomBytes(12).toString("hex"),
    forensics: {
      goal: req.goal,
      model: OLLIE.model,
      scope: s.policy.tools.join(", "),
      identity: `${req.agent} / signer ${s.signer.pubkey.slice(0, 12)}...`,
      autoApproved,
      contextHash: sha256(req.context),
      whatRan:
        decision.answer === "allow"
          ? `${req.tool} ${decision.amount ?? ""} USDC -> ${decision.payee ?? "n/a"}`.trim()
          : `nothing (${decision.answer})`,
    },
    signer: { pubkey: s.signer.pubkey, tee: s.signer.tee },
  };
  const signature = s.signer.signSync!(JSON.stringify(body));
  const record: DecisionRecord = {
    ...body,
    signature,
    status: decision.answer === "ask" ? "waiting" : "done",
  };
  s.records.set(record.id, record);
  s.usedNonces.add(record.nonce);
  return record;
}
