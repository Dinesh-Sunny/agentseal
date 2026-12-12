// Signer = swap point 1. MockSigner: real Ed25519 signatures, key held in this process.
// Live: remote.ts, the key inside a GCP Confidential VM (AMD SEV-SNP), same interface.

import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";

export interface Signer {
  tee: "mock" | "amd-sev-snp";
  pubkey: string; // hex of the raw Ed25519 public key
  sign(message: string): Promise<string>; // hex signature
  signSync?(message: string): string; // mock only, for the old 3-panel demo
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** seed: optional 32-byte Ed25519 seed, so the key survives restarts and matches the devnet wallet. */
export function createMockSigner(seed?: Uint8Array): Signer {
  const { publicKey, privateKey } = seed ? fromSeed(seed) : generateKeyPairSync("ed25519");
  return {
    tee: "mock",
    pubkey: rawPubkeyHex(publicKey),
    sign: async (message) => sign(null, Buffer.from(message), privateKey).toString("hex"),
    signSync: (message) => sign(null, Buffer.from(message), privateKey).toString("hex"),
  };
}

export function verifySignature(pubkeyHex: string, message: string, signatureHex: string): boolean {
  try {
    // Wrap the raw 32-byte key in the Ed25519 SPKI header so Node can read it.
    const der = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(pubkeyHex, "hex")]);
    return verify(null, Buffer.from(message), { key: der, format: "der", type: "spki" }, Buffer.from(signatureHex, "hex"));
  } catch {
    return false; // fail closed
  }
}

function rawPubkeyHex(key: KeyObject): string {
  const der = key.export({ format: "der", type: "spki" });
  return der.subarray(der.length - 32).toString("hex");
}

function fromSeed(seed: Uint8Array): { publicKey: KeyObject; privateKey: KeyObject } {
  // PKCS#8 header for a raw Ed25519 private key seed.
  const privateKey = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed)]), format: "der", type: "pkcs8" });
  return { privateKey, publicKey: createPublicKey(privateKey) };
}
