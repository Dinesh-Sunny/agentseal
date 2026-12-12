// Creates the demo-only Solana devnet wallet that signs SealedAgent records.
// Writes SEALED_SIGNER_SEED into .env.local (only if it's not there yet) and prints the address
// to fund at https://faucet.solana.com. The seed never leaves your machine.
// Run: node scripts/new-wallet.mjs

import { createKeyPairSignerFromPrivateKeyBytes } from "@solana/kit";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, appendFileSync } from "node:fs";

const file = ".env.local";
const text = existsSync(file) ? readFileSync(file, "utf8") : "";
let seed = text.match(/^SEALED_SIGNER_SEED=([0-9a-f]{64})$/m)?.[1];
if (!seed) {
  seed = randomBytes(32).toString("hex");
  appendFileSync(file, `${text && !text.endsWith("\n") ? "\n" : ""}# Demo-only devnet wallet (never commit)\nSEALED_SIGNER_SEED=${seed}\n`, { mode: 0o600 });
  console.log("Saved a new SEALED_SIGNER_SEED to .env.local");
} else {
  console.log("Using the SEALED_SIGNER_SEED already in .env.local");
}
const signer = await createKeyPairSignerFromPrivateKeyBytes(Uint8Array.from(Buffer.from(seed, "hex")));
console.log(`\nDevnet wallet: ${signer.address}\nFund it (Devnet, 1 SOL): https://faucet.solana.com\n`);
