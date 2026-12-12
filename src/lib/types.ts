// Shared shapes. Names match the Architecture tab of the SealedAgent doc.

/** Where a value came from. Only "record" is trusted. */
export type Source = "record" | "user" | "chat" | "review" | "email" | "agent";

export type Tool =
  | "get_order"
  | "refund"
  | "create_discount"
  | "pay_supplier"
  | "buy_label"
  | "refund_to"
  | "send_all";

/** A value plus the place it came from (the instruction-source rule reads this). */
export interface Tagged<T> {
  value: T;
  source: Source;
}

/** What the agent asks for. The agent can only ask. */
export interface ToolRequest {
  session: string;
  agent: string; // "ollie"
  tool: Tool;
  args: Record<string, Tagged<string | number>>;
  context: string; // the text that led to this request (hashed into the record)
  goal: string; // the agent's stated goal (forensics question 1)
}

export type Answer = "allow" | "deny" | "ask" | "modify";

export interface Decision {
  answer: Answer;
  rule: string; // which rule decided, e.g. "R2 refund destination"
  reason: string; // one plain sentence, shown on the card
  payee?: string; // resolved from trusted records only
  amount?: number; // USDC
}

/** The 7 forensics questions from the OWASP summit talk. */
export interface Forensics {
  goal: string;
  model: string;
  scope: string;
  identity: string;
  autoApproved: boolean;
  contextHash: string;
  whatRan: string;
}

/** The evidence. Signed inside the TEE (mock today). */
export interface DecisionRecord {
  v: 1;
  id: string;
  time: string;
  session: string;
  agent: string;
  tool: Tool;
  args: Record<string, Tagged<string | number>>;
  inputHash: string;
  policyHash: string;
  decision: Decision;
  nonce: string;
  forensics: Forensics;
  signer: { pubkey: string; tee: "mock" | "amd-sev-snp" };
  signature: string;
  tx?: { sig: string; explorerUrl: string; mock: boolean };
  status: "done" | "waiting" | "approved";
}

export type Mode = "sealed" | "plain";

/** One row in the decision feed. Plain-agent rows have no record. */
export interface FeedItem {
  id: string;
  mode: Mode;
  moment: number;
  title: string;
  answer: Answer | "paid" | "pending" | "refused" | "served";
  reason: string;
  amount?: number;
  payee?: string;
  recordId?: string;
  harm?: boolean; // plain mode: the attacker won this one
  tx?: { sig: string; explorerUrl: string; mock: boolean };
}

export interface ChatMessage {
  id: string;
  from: "customer" | "ollie" | "system";
  name: string;
  text: string;
}

export interface Check {
  label: string;
  ok: boolean;
  detail: string;
}

export interface PassportResult {
  agent: string;
  sealed: boolean;
  codeHash: string;
  policyHash: string;
  records: number;
  denials: number;
  served: boolean;
  reason: string;
}

export interface PolicyState {
  liveHash: string;
  pending?: { field: string; from: number; to: number; hash: string; goLive: string };
}

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };
