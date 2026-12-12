// Chain = swap point 2. Today: MockChain (in-memory). Later: Solana devnet via Solana Kit.
// Mock transactions are labelled mock everywhere so the demo stays honest.

import { randomBytes } from "node:crypto";

export interface TxResult {
  sig: string;
  explorerUrl: string;
  mock: boolean;
}

export interface Chain {
  transfer(from: string, to: string, usdc: number, memo: string): TxResult;
  memo(memo: string): TxResult;
  balance(wallet: string): number;
}

export function createMockChain(start: Record<string, number>): Chain {
  const balances = new Map(Object.entries(start));
  const tx = (): TxResult => {
    const sig = randomBytes(32).toString("base64url");
    return { sig, explorerUrl: `https://explorer.solana.com/tx/${sig}?cluster=devnet`, mock: true };
  };
  return {
    transfer(from, to, usdc) {
      balances.set(from, (balances.get(from) ?? 0) - usdc);
      balances.set(to, (balances.get(to) ?? 0) + usdc);
      return tx();
    },
    memo: () => tx(),
    balance: (w) => balances.get(w) ?? 0,
  };
}
