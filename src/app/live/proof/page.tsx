"use client";
// Proof: the signed ledger, a verifier anyone can run, the Agent Passport, and the data-flow map.

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ThinkingLoader } from "@/components/aui/thinking-loader";
import { AgentLedger } from "@/components/live/AgentLedger";
import { agent, useLive } from "@/components/live/LiveProvider";
import { C } from "@/components/live/palette";
import { ThreatModel } from "@/components/live/ThreatModel";
import { Card, PageHead } from "@/components/live/ui";

export default function Page() {
  return (
    <Suspense>
      <Proof />
    </Suspense>
  );
}

type Check = { label: string; ok: boolean };

function Proof() {
  const { s } = useLive();
  const q = useSearchParams();
  const router = useRouter();
  const id = q.get("id") ?? undefined;
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    let on = true;
    new Promise((r) => setTimeout(r, 1400)) // let the checks play out visibly
      .then(() => agent<{ checks?: Check[] }>({ action: "verify", recordId: id }))
      .then((r) => on && (setChecks(r.checks ?? []), setBusy(false)));
    return () => {
      on = false;
    };
  }, [id]);

  if (!s) return null;
  const verify = (rid: string) => {
    setBusy(true);
    setChecks(null);
    router.replace(`/live/proof?id=${rid}`);
  };

  return (
    <>
      <PageHead title="Proof" sub="Every decision is signed inside the TEE and recorded on Solana. Anyone can check it - no need to trust us." />
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Ledger" hint="ledge's signed decisions, newest first. Hover to see records from the same chat.">
          <AgentLedger entries={s.ledger} onVerify={verify} selected={id} />
        </Card>
        <div className="grid content-start gap-5">
          <Card title="Verify a record" hint={id ? `Checking ${id}` : "Pick Verify on any ledger row"}>
            {!id ? (
              <p className="rounded-2xl bg-[#f6f6f3] p-4 text-sm text-[#6b6a64]">Seven checks, run by anyone: signature, attested key, public policy, nonce, input hash, the 7 forensics answers, on-chain proof.</p>
            ) : busy || !checks ? (
              <div className="py-6"><ThinkingLoader phases={["Fetching record", "Checking signature", "Checking attested key", "Matching policy hash", "Finding it on Solana"]} interval={280} /></div>
            ) : (
              <ul className="grid gap-1.5">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm" style={{ background: c.ok ? "#f3f8f4" : "#fdf1f1" }}>
                    <span className="font-bold" style={{ color: c.ok ? C.good : C.crit }}>{c.ok ? "✓" : "✕"}</span>
                    {c.label}
                  </li>
                ))}
                <li className="mt-1 text-center text-xs font-semibold" style={{ color: checks.every((c) => c.ok) ? C.good : C.crit }}>{checks.filter((c) => c.ok).length} of {checks.length} pass</li>
                {(() => {
                  const f = s.ledger.find((e) => e.id === id)?.forensics;
                  if (!f) return null;
                  const rows: [string, string][] = [["Goal", f.goal], ["Model", f.model], ["Scope", f.scope], ["Identity", f.identity], ["Auto-approved", f.autoApproved ? "yes" : "no"], ["Context", `${f.context.slice(0, 16)}... (hash)`], ["What ran", f.ran]];
                  return (
                    <li className="mt-3">
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#9a9992]">7 forensics answers</div>
                      <dl className="grid gap-1 rounded-xl bg-[#f6f6f3] p-3 text-xs">
                        {rows.map(([k, v]) => (
                          <div key={k} className="flex gap-3"><dt className="w-24 shrink-0 text-[#6b6a64]">{k}</dt><dd className="min-w-0 break-words font-mono text-[11px]">{v}</dd></div>
                        ))}
                      </dl>
                    </li>
                  );
                })()}
              </ul>
            )}
          </Card>
          <TeeCard />
          <WalletCard />
          <Card title="Agent Passport" hint="What other apps get from verifyAgent()">
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: C.ledge }}>O</div>
              <div className="min-w-0">
                <div className="text-sm font-semibold">Ollie @ ledge</div>
                <div className="truncate font-mono text-[11px] text-[#6b6a64]">{s.signer}</div>
              </div>
              <span className="ml-auto shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: C.good }}>✓ verified</span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-y-1.5 rounded-2xl bg-[#f6f6f3] p-3 text-xs">
              <dt className="text-[#6b6a64]">Key sealed in</dt><dd className="text-right">{s.attestation ? "AMD SEV-SNP (GCP)" : "TEE (mock)"}</dd>
              <dt className="text-[#6b6a64]">Policy hash</dt><dd className="text-right font-mono">{s.policyHash.slice(0, 12)}...</dd>
              <dt className="text-[#6b6a64]">Code hash</dt><dd className="text-right font-mono" title="Mock attestation until Confidential Compute">{s.passport.codeHash.slice(0, 12)}...</dd>
              <dt className="text-[#6b6a64]">AIBOM hash</dt><dd className="text-right font-mono" title={`${s.passport.aibom.models.join(", ")} · ${s.passport.aibom.router}`}>{s.passport.aibomHash.slice(0, 12)}...</dd>
              <dt className="text-[#6b6a64]">Signed records</dt><dd className="text-right tabular-nums">{s.ledge.records}</dd>
              <dt className="text-[#6b6a64]">Denials</dt><dd className="text-right tabular-nums">{s.passport.denials}</dd>
            </dl>
            {s.registryTx && (
              <a href={`https://explorer.solana.com/tx/${s.registryTx}?cluster=devnet`} target="_blank" rel="noreferrer" className="mt-2 block text-xs font-semibold text-[#257de0] hover:underline">Key registered on Solana devnet ↗</a>
            )}
            <PassportTry />
            <p className="mt-3 rounded-2xl border border-dashed border-[#dcdbd5] p-3 text-xs text-[#6b6a64]">nook has no passport - no app can check what its agent will do.</p>
          </Card>
        </div>
      </section>
      <Card title="Where the data goes" hint="Click a box or a flow square. ! = untrusted text, lock = protected. The dot traces one refund.">
        <ThreatModel />
      </Card>
    </>
  );
}

/** Where the signing key lives, and the attestation we checked before trusting it. */
function TeeCard() {
  const { s } = useLive();
  if (!s) return null;
  const a = s.attestation;
  if (!a)
    return (
      <Card title="Sealed key" hint="Confidential VM attestation">
        <p className="text-sm text-[#6b6a64]">Mock signer in this server. {s.teeConfigured ? `Confidential VM not reachable yet: ${s.teeError ?? "will retry on the next record"}.` : "No Confidential VM configured."}</p>
      </Card>
    );
  const row = (ok: boolean, label: string, note: string) => (
    <li className="flex items-start gap-2">
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[10px] text-white" style={{ background: ok ? C.good : C.crit }}>{ok ? "✓" : "!"}</span>
      <span><span className="font-medium">{label}</span> <span className="text-[#6b6a64]">{note}</span></span>
    </li>
  );
  return (
    <Card title="Sealed key" hint="GCP Confidential VM, AMD SEV-SNP">
      <ul className="grid gap-2 text-xs">
        {row(a.bound, "Key made inside the VM", "The SEV-SNP report carries a hash of this exact key.")}
        {row(a.amd.ok, "AMD signed the report", a.amd.note)}
        {row(a.google.ok, "Google vouches for the VM", a.google.ok ? `${a.google.instance} · ${a.google.zone}` : a.google.note)}
      </ul>
      <dl className="mt-3 grid grid-cols-2 gap-y-1.5 rounded-2xl bg-[#f6f6f3] p-3 text-xs">
        <dt className="text-[#6b6a64]">Measurement</dt><dd className="text-right font-mono" title={a.measurement}>{a.measurement.slice(0, 16)}...</dd>
        <dt className="text-[#6b6a64]">Report hash</dt><dd className="text-right font-mono" title={a.reportHash}>{a.reportHash.slice(0, 16)}...</dd>
        <dt className="text-[#6b6a64]">VM</dt><dd className="text-right">{a.instance} · {a.zone}</dd>
      </dl>
    </Card>
  );
}

/** The devnet wallet = the record-signing key. Shows balance and where to fund it. */
function WalletCard() {
  const { s } = useLive();
  const [w, setW] = useState<{ address: string | null; balance: number | null } | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => agent<{ address: string | null; balance: number | null }>({ action: "wallet" }).then((r) => on && setW(r));
    load();
    const id = setInterval(load, 15000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, []);
  if (!w) return null;
  if (!w.address)
    return (
      <Card title="Solana devnet" hint="Records use the mock chain">
        <p className="rounded-2xl bg-[#f6f6f3] p-3 text-xs text-[#6b6a64]">Set SEALED_SIGNER_SEED to write every record&apos;s hash to Solana devnet.</p>
      </Card>
    );
  const low = (w.balance ?? 0) < 0.01;
  return (
    <Card title="Solana devnet" hint={s?.attestation ? "The shop wallet: pays for devnet records and refunds. Records are signed by the sealed key in the VM." : "This key signs every record and pays for its devnet memo"}>
      <div className="rounded-2xl bg-[#f6f6f3] p-3 text-xs">
        <div className="text-[#6b6a64]">Wallet</div>
        <a href={`https://explorer.solana.com/address/${w.address}?cluster=devnet`} target="_blank" rel="noreferrer" className="block truncate font-mono text-[12px] underline-offset-2 hover:underline">{w.address}</a>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[#6b6a64]">Balance</span>
          <span className="font-semibold tabular-nums" style={{ color: low ? C.crit : C.good }}>{w.balance === null ? "unknown" : `${w.balance.toFixed(3)} SOL`}</span>
        </div>
      </div>
      {low && (
        <a href="https://faucet.solana.com" target="_blank" rel="noreferrer" className="mt-2 block rounded-full bg-[#1a1a1a] py-2 text-center text-xs font-semibold text-white">Fund it at faucet.solana.com ↗</a>
      )}
    </Card>
  );
}

/** Calls verifyAgent() the way another app would and shows the raw answer. */
function PassportTry() {
  const [res, setRes] = useState<string | null>(null);
  return (
    <div className="mt-3">
      <button onClick={() => agent<Record<string, unknown>>({ action: "verifyAgent" }).then((r) => setRes(JSON.stringify(r, null, 2)))} className="w-full rounded-full bg-[#1a1a1a] py-2 text-xs font-semibold text-white hover:bg-black">
        Call verifyAgent() as another app
      </button>
      {res && <pre className="mt-2 max-h-56 overflow-auto rounded-xl bg-[#1a1a1a] p-3 text-[10px] leading-relaxed text-[#e8e7e2]">{res}</pre>}
    </div>
  );
}
