// Real Solana devnet anchoring. Each signed SealedAgent record's hash is written to devnet with
// the Memo program, paid and signed by the same Ed25519 key that signs the record - so the
// on-chain signer IS the record signer. Turned on by SEALED_SIGNER_SEED (32-byte hex seed of a
// demo-only devnet wallet). Without it, or when a send fails, the app stays on the mock chain.

import { getAddMemoInstruction } from "@solana-program/memo";
import {
  appendTransactionMessageInstruction,
  createKeyPairSignerFromPrivateKeyBytes,
  createSolanaRpc,
  createTransactionMessage,
  devnet,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type KeyPairSigner,
} from "@solana/kit";

const RPC_URL = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

export const devnetEnabled = () => /^[0-9a-f]{64}$/i.test(process.env.SEALED_SIGNER_SEED ?? "");
export const seedBytes = () => Uint8Array.from(Buffer.from(process.env.SEALED_SIGNER_SEED ?? "", "hex"));

let signerP: Promise<KeyPairSigner> | null = null;
const signer = () => (signerP ??= createKeyPairSignerFromPrivateKeyBytes(seedBytes()));
const rpc = () => createSolanaRpc(devnet(RPC_URL));

export async function devnetAddress(): Promise<string | null> {
  return devnetEnabled() ? (await signer()).address : null;
}

export async function devnetBalance(): Promise<number | null> {
  if (!devnetEnabled()) return null;
  try {
    const { value } = await rpc().getBalance((await signer()).address).send();
    return Number(value) / 1e9;
  } catch {
    return null;
  }
}

/** Write a memo to devnet without waiting for confirmation. Returns the signature, or null. */
export async function anchorMemo(memo: string): Promise<string | null> {
  if (!devnetEnabled()) return null;
  try {
    const me = await signer();
    const client = rpc();
    const { value: blockhash } = await client.getLatestBlockhash().send();
    const message = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(me, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo }), m),
    );
    const tx = await signTransactionMessageWithSigners(message);
    await client.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: "base64", preflightCommitment: "confirmed" }).send();
    return getSignatureFromTransaction(tx);
  } catch (e) {
    console.error("[devnet] anchor failed, staying on mock:", (e as Error).message);
    return null;
  }
}
