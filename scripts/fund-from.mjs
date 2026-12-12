// Tops up the SealedAgent devnet wallet from an old devnet wallet you already have.
// Reads a Solana CLI keypair file (a JSON array of 64 numbers, e.g. ~/.config/solana/id.json),
// shows its devnet balance, and sends 0.1 SOL (or the amount you pass) to the SealedAgent wallet.
// Run:  node scripts/fund-from.mjs ~/.config/solana/id.json [amountSol]
// Devnet only. The key file is read locally and never printed or sent anywhere.

import { getTransferSolInstruction } from "@solana-program/system";
import {
  appendTransactionMessageInstruction, createKeyPairSignerFromBytes, createKeyPairSignerFromPrivateKeyBytes, createSolanaRpc,
  createTransactionMessage, devnet, getBase64EncodedWireTransaction, getSignatureFromTransaction, lamports, pipe,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from "@solana/kit";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

const [file, amountArg] = process.argv.slice(2);
if (!file) {
  console.log("Usage: node scripts/fund-from.mjs <keypair.json> [amountSol]");
  process.exit(1);
}
const seed = readFileSync(".env.local", "utf8").match(/^SEALED_SIGNER_SEED=([0-9a-f]{64})$/m)?.[1];
if (!seed) {
  console.log("No SEALED_SIGNER_SEED in .env.local - run: node scripts/new-wallet.mjs");
  process.exit(1);
}
const rpc = createSolanaRpc(devnet("https://api.devnet.solana.com"));
const from = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(file.replace(/^~/, homedir()), "utf8"))));
const to = await createKeyPairSignerFromPrivateKeyBytes(Uint8Array.from(Buffer.from(seed, "hex")));
const sol = (a) => Number(a) / 1e9;
const { value: have } = await rpc.getBalance(from.address).send();
console.log(`Old wallet ${from.address}: ${sol(have)} SOL on devnet`);
const amount = BigInt(Math.round(Number(amountArg ?? 0.1) * 1e9));
if (have < amount + 10_000n) {
  console.log("Not enough devnet SOL in that wallet to send. Try another keypair file or a faucet.");
  process.exit(1);
}
const { value: blockhash } = await rpc.getLatestBlockhash().send();
const tx = await signTransactionMessageWithSigners(pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(from, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
  (m) => appendTransactionMessageInstruction(getTransferSolInstruction({ source: from, destination: to.address, amount: lamports(amount) }), m),
));
await rpc.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: "base64" }).send();
console.log(`Sent ${sol(amount)} SOL to ${to.address}\nhttps://explorer.solana.com/tx/${getSignatureFromTransaction(tx)}?cluster=devnet`);
