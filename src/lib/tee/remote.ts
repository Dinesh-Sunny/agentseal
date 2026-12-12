// Signer = swap point 1, live: the key lives in a GCP Confidential VM (AMD SEV-SNP).
// We only trust it after checking its attestation:
//  1. AMD signed the SEV-SNP report (VCEK -> ASK -> ARK chain from AMD's key server).
//  2. The report's REPORT_DATA = sha512("agentseal:v1:" + pubkey), so the key was made inside that VM.
//  3. Google signed an identity token for the VM (project, zone, instance).
// Env: TEE_SIGNER_URL (http://<vm-ip>:8080), TEE_SIGNER_TOKEN. Missing or failing -> mock signer.

import { createHash, createPublicKey, verify as cryptoVerify, X509Certificate } from "node:crypto";
import type { Signer } from "./signer";

export type Attestation = {
  measurement: string;
  reportHash: string;
  bound: boolean; // REPORT_DATA matches the key
  amd: { ok: boolean; note: string };
  google: { ok: boolean; note: string; project?: string; zone?: string; instance?: string };
  instance: string;
  zone: string;
};

export type RemoteSigner = Signer & { attestation: Attestation };

const URL_ = () => process.env.TEE_SIGNER_URL;
export const teeConfigured = () => Boolean(URL_() && process.env.TEE_SIGNER_TOKEN);

async function getJson<T>(url: string, init?: RequestInit, ms = 4000): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json() as Promise<T>;
}

/** AMD VCEK signature over the report, and the VCEK -> ASK -> ARK chain (Milan). */
async function verifyAmd(report: Buffer): Promise<{ ok: boolean; note: string }> {
  try {
    const tcb = report.subarray(0x180, 0x188); // reported TCB: bl, tee, ..., snp, ucode
    const chip = report.subarray(0x1a0, 0x1e0).toString("hex");
    const kds = "https://kdsintf.amd.com/vcek/v1/Milan";
    const q = `blSPL=${tcb[0]}&teeSPL=${tcb[1]}&snpSPL=${tcb[6]}&ucodeSPL=${tcb[7]}`;
    const [vcekDer, chainPem] = await Promise.all([
      fetch(`${kds}/${chip}?${q}`, { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`VCEK ${r.status}`)))),
      fetch(`${kds}/cert_chain`, { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`chain ${r.status}`)))),
    ]);
    const vcek = new X509Certificate(Buffer.from(vcekDer));
    const [askPem, arkPem] = chainPem.split(/(?=-----BEGIN CERTIFICATE-----)/);
    const ask = new X509Certificate(askPem);
    const ark = new X509Certificate(arkPem);
    const chainOk = ark.verify(ark.publicKey) && ask.verify(ark.publicKey) && vcek.verify(ask.publicKey);
    // Signature: r and s are 72-byte little-endian fields; P-384 uses the low 48 bytes.
    const le = (b: Buffer) => Buffer.from(b.subarray(0, 48)).reverse();
    const sig = Buffer.concat([le(report.subarray(0x2a0, 0x2e8)), le(report.subarray(0x2e8, 0x330))]);
    const sigOk = cryptoVerify("sha384", report.subarray(0, 0x2a0), { key: vcek.publicKey, dsaEncoding: "ieee-p1363" }, sig);
    return chainOk && sigOk ? { ok: true, note: "Report signed by AMD (VCEK -> ASK -> ARK)." } : { ok: false, note: `AMD check failed (chain ${chainOk}, signature ${sigOk}).` };
  } catch (e) {
    return { ok: false, note: `AMD key server not reachable: ${(e as Error).message}` };
  }
}

/** Google-signed instance identity token (RS256, Google's public certs). */
async function verifyGoogle(token: string | null): Promise<Attestation["google"]> {
  if (!token) return { ok: false, note: "No identity token." };
  try {
    const [h, p, s] = token.split(".");
    const header = JSON.parse(Buffer.from(h, "base64url").toString());
    const payload = JSON.parse(Buffer.from(p, "base64url").toString());
    const { keys } = await getJson<{ keys: (JsonWebKey & { kid: string })[] }>("https://www.googleapis.com/oauth2/v3/certs");
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return { ok: false, note: "Google key not found." };
    const ok =
      cryptoVerify("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk as unknown as import("node:crypto").JsonWebKey, format: "jwk" }), Buffer.from(s, "base64url")) &&
      payload.aud === "agentseal" &&
      String(payload.iss).includes("accounts.google.com");
    const ce = payload.google?.compute_engine ?? {};
    return { ok, note: ok ? "Signed by Google for this VM." : "Google signature check failed.", project: ce.project_id, zone: ce.zone, instance: ce.instance_name };
  } catch (e) {
    return { ok: false, note: `Google check failed: ${(e as Error).message}` };
  }
}

type AttestationResponse = { pubkey: string; report: string; reportData: string; measurement: string; identityToken: string | null; instance: string; zone: string };

export async function createRemoteSigner(): Promise<RemoteSigner> {
  const base = URL_()!;
  const a = await getJson<AttestationResponse>(`${base}/attestation`);
  const report = Buffer.from(a.report, "base64");
  const expected = createHash("sha512").update(`agentseal:v1:${a.pubkey}`).digest("hex");
  const bound = report.subarray(0x50, 0x90).toString("hex") === expected;
  const [amd, google] = await Promise.all([verifyAmd(report), verifyGoogle(a.identityToken)]);
  const attestation: Attestation = {
    measurement: report.subarray(0x90, 0xc0).toString("hex"),
    reportHash: createHash("sha256").update(report).digest("hex"),
    bound,
    amd,
    google,
    instance: a.instance,
    zone: a.zone,
  };
  if (!bound) throw new Error("Attestation report is not bound to the signer key.");
  return {
    tee: "amd-sev-snp",
    pubkey: a.pubkey,
    attestation,
    async sign(message) {
      const r = await getJson<{ signature: string }>(`${base}/sign`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${process.env.TEE_SIGNER_TOKEN}` },
        body: JSON.stringify({ message }),
      });
      return r.signature;
    },
  };
}
