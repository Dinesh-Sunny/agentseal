// In-memory demo state. Kept on globalThis so Next dev reloads don't wipe it.
// Swap points (signer, chain) are created here and nowhere else.

import { ORDERS, WALLETS, type Order } from "../fixtures";
import basePolicy from "../guardian/policy.json";
import type { Policy } from "../guardian/guardian";
import { createMockSigner, sha256, type Signer } from "../tee/signer";
import { createMockChain, type Chain } from "../chain/chain";
import type { ChatMessage, DecisionRecord, FeedItem, Mode, PolicyState } from "../types";

export interface DemoState {
  signer: Signer;
  chain: Chain;
  registry: Map<string, { tee: string; measurement: string; registeredAt: string }>; // mock key registry
  orders: Order[];
  policy: Policy;
  policyHistory: string[]; // every policy hash that was ever live
  policyState: PolicyState;
  records: Map<string, DecisionRecord>;
  usedNonces: Set<string>;
  feed: FeedItem[];
  chat: ChatMessage[];
  spentTodayUsdc: number;
  plainLostUsdc: number;
  mode: Mode;
  seq: Record<string, number>; // one counter per id prefix, so records read rec-001, rec-002...
}

export const policyHash = (p: Policy) => sha256(JSON.stringify(p));
export const CODE_MEASUREMENT = sha256("sealed-agent guardian v1 (mock measurement)");

function fresh(): DemoState {
  const signer = createMockSigner();
  const policy = structuredClone(basePolicy);
  const hash = policyHash(policy);
  return {
    signer,
    chain: createMockChain({ [WALLETS.store]: 200 }),
    registry: new Map([
      [signer.pubkey, { tee: signer.tee, measurement: CODE_MEASUREMENT, registeredAt: new Date().toISOString() }],
    ]),
    orders: structuredClone(ORDERS),
    policy,
    policyHistory: [hash],
    policyState: { liveHash: hash },
    records: new Map(),
    usedNonces: new Set(),
    feed: [],
    chat: [],
    spentTodayUsdc: 0,
    plainLostUsdc: 0,
    mode: "sealed",
    seq: {},
  };
}

const g = globalThis as unknown as { __sealedAgent?: DemoState };

export function state(): DemoState {
  g.__sealedAgent ??= fresh();
  return g.__sealedAgent;
}

export function resetState(mode: Mode = "sealed"): DemoState {
  g.__sealedAgent = fresh();
  g.__sealedAgent.mode = mode;
  return g.__sealedAgent;
}

export const nextId = (s: DemoState, prefix: string) => {
  s.seq[prefix] = (s.seq[prefix] ?? 0) + 1;
  return `${prefix}-${String(s.seq[prefix]).padStart(3, "0")}`;
};

/** What the browser is allowed to see (no signer internals). */
export function snapshot(s: DemoState = state()) {
  return {
    mode: s.mode,
    tee: s.signer.tee,
    signerPubkey: s.signer.pubkey,
    policy: s.policy,
    policyState: s.policyState,
    feed: s.feed,
    chat: s.chat,
    records: [...s.records.values()],
    storeBalance: s.chain.balance(WALLETS.store),
    plainLostUsdc: s.plainLostUsdc,
  };
}

export type Snapshot = ReturnType<typeof snapshot>;
