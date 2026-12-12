// Real Solana devnet anchoring. Each signed AgentSeal record's hash is written to devnet with
// the Memo program, paid by the shop's devnet wallet (the key registry memo links the sealed signing key). Turned on by SEALED_SIGNER_SEED (32-byte hex seed of a
// demo-only devnet wallet). Without it, or when a send fails, the app stays on the mock chain.

import { getAddMemoInstruction } from "@solana-program/memo";
import { getTransferSolInstruction } from "@solana-program/system";
import { createHash } from "node:crypto";
import {
  appendTransactionMessageInstruction,
  createKeyPairSignerFromPrivateKeyBytes,
  createSolanaRpc,
  createTransactionMessage,
  devnet,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  lamports,
  type Address,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type KeyPairSigner,
} from "@solana/kit";

// Public devnet RPCs rate-limit shared IPs (a hackathon venue). Try our own URL first, then fall back.
const RPC_URLS = [
  process.env.SOLANA_RPC_URL,
  "https://api.devnet.solana.com",
  "https://solana-devnet-rpc.publicnode.com",
].filter(Boolean) as string[];
export const explorerTx = (sig: string) =>
  `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddress = (a: string) =>
  `https://explorer.solana.com/address/${a}?cluster=devnet`;

export const devnetEnabled = () =>
  /^[0-9a-f]{64}$/i.test(process.env.SEALED_SIGNER_SEED ?? "");
export const seedBytes = () =>
  Uint8Array.from(Buffer.from(process.env.SEALED_SIGNER_SEED ?? "", "hex"));

let signerP: Promise<KeyPairSigner> | null = null;
const signer = () =>
  (signerP ??= createKeyPairSignerFromPrivateKeyBytes(seedBytes()));
const clients = RPC_URLS.map((u) => createSolanaRpc(devnet(u)));
let healthy = 0; // index of the last RPC that worked
/** Run fn against each RPC in turn, starting with the last one that worked. */
async function withRpc<T>(
  fn: (client: (typeof clients)[number]) => Promise<T>,
): Promise<T> {
  let err: unknown;
  for (let k = 0; k < clients.length; k++) {
    const i = (healthy + k) % clients.length;
    try {
      const out = await fn(clients[i]);
      healthy = i;
      return out;
    } catch (e) {
      err = e;
    }
  }
  throw err;
}

export async function devnetAddress(): Promise<string | null> {
  return devnetEnabled() ? (await signer()).address : null;
}

export async function devnetBalance(): Promise<number | null> {
  if (!devnetEnabled()) return null;
  try {
    const address = (await signer()).address;
    const { value } = await withRpc((c) => c.getBalance(address).send());
    return Number(value) / 1e9;
  } catch {
    return null;
  }
}

/** Devnet stand-in for USDC: 1 USDC = 0.001 devnet SOL (enough to keep new accounts rent-exempt). */
export const SOL_PER_USDC = 0.001;

/** A stable, valid devnet address for a demo customer (they paid with this wallet). */
const payers = new Map<string, Promise<Address>>();
export function payerAddress(name: string): Promise<Address> {
  if (!payers.has(name)) {
    const seed = createHash("sha256")
      .update(`sealedagent-demo-payer:${name}`)
      .digest();
    payers.set(
      name,
      createKeyPairSignerFromPrivateKeyBytes(Uint8Array.from(seed)).then(
        (k) => k.address,
      ),
    );
  }
  return payers.get(name)!;
}

/** Write a memo to devnet (optionally with a SOL transfer in the same transaction) without waiting
 * for confirmation. Returns the signature, or null. */
export async function anchorMemo(
  memo: string,
  transfer?: { to: Address; usdc: number },
): Promise<string | null> {
  if (!devnetEnabled()) return null;
  try {
    const me = await signer();
    return await withRpc(async (client) => {
      const { value: blockhash } = await client.getLatestBlockhash().send();
      const withMemo = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(me, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
        (m) =>
          appendTransactionMessageInstruction(
            getAddMemoInstruction({ memo }),
            m,
          ),
      );
      const message = transfer
        ? appendTransactionMessageInstruction(
            getTransferSolInstruction({
              source: me,
              destination: transfer.to,
              amount: lamports(
                BigInt(Math.round(transfer.usdc * SOL_PER_USDC * 1e9)),
              ),
            }),
            withMemo,
          )
        : withMemo;
      const tx = await signTransactionMessageWithSigners(message);
      await client
        .sendTransaction(getBase64EncodedWireTransaction(tx), {
          encoding: "base64",
          preflightCommitment: "confirmed",
        })
        .send();
      return getSignatureFromTransaction(tx);
    });
  } catch (e) {
    console.error(
      "[devnet] anchor failed, staying on mock:",
      (e as Error).message,
    );
    return null;
  }
}
