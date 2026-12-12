"use client";
// Proof that Solana devnet and the TEE are doing real work: counts plus clickable explorer links.

import Link from "next/link";
import type { Interaction, LiveSummary } from "@/lib/live/engine";
import { C } from "./palette";
import { Card } from "./ui";

const SOL_PER_USDC = 0.001;
export const txUrl = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const addrUrl = (addr: string) => `https://explorer.solana.com/address/${addr}?cluster=devnet`;
const short = (x: string, n = 6) => (x.length > n * 2 + 3 ? `${x.slice(0, n)}...${x.slice(-n)}` : x);

function Ext({ href, children, title }: { href: string; children: React.ReactNode; title?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" title={title} className="font-mono underline decoration-black/20 underline-offset-2 hover:decoration-black">
      {children} ↗
    </a>
  );
}

function Tile({ label, value, sub, muted }: { label: string; value: React.ReactNode; sub?: React.ReactNode; muted?: boolean }) {
  return (
    <div className={`min-w-0 rounded-2xl bg-[#f6f6f3] p-3 ${muted ? "opacity-60" : ""}`}>
      <div className="text-[11px] text-[#6b6a64]">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold leading-tight tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 truncate text-[11px] text-[#6b6a64]">{sub}</div>}
    </div>
  );
}

function Tick({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <b style={{ color: ok ? C.good : C.crit }}>{ok ? "✓" : "✕"}</b>
      {children}
    </span>
  );
}

/** Overview panel: devnet records, refunds, registry, wallet, latest txs, and TEE status. */
export function ChainProof({ s }: { s: LiveSummary }) {
  const onChain = s.ledger.filter((r) => r.devnet);
  const refunds = onChain.filter((r) => r.amount && r.payee);
  const sol = refunds.reduce((a, r) => a + (r.amount ?? 0), 0) * SOL_PER_USDC;
  const devnet = s.chain === "devnet";
  const att = s.tee === "amd-sev-snp" ? s.attestation : null;

  return (
    <Card title="Proof on Solana + TEE" hint="Every link opens the public record" right={<Link href="/live/proof" className="text-xs font-medium text-[#6b6a64] hover:text-black">Verify →</Link>}>
      {devnet ? (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Records on devnet" value={onChain.length} sub={`of ${s.ledger.length} signed`} />
          <Tile label="Refunds paid on devnet" value={refunds.length} sub={`${sol.toFixed(3)} SOL (USDC stand-in)`} />
          <Tile label="Key registry" value={s.registryTx ? <span className="text-sm"><Ext href={txUrl(s.registryTx)}>{short(s.registryTx)}</Ext></span> : "-"} sub="signing key + attestation" />
          <Tile label="Shop wallet" value={s.devnetAddress ? <span className="text-sm"><Ext href={addrUrl(s.devnetAddress)}>{short(s.devnetAddress, 4)}</Ext></span> : "-"} sub="every tx it sent" />
        </div>
      ) : (
        <p className="rounded-2xl bg-[#f6f6f3] p-3 text-xs text-[#9a9992]">Chain: mock (devnet not reachable)</p>
      )}

      {devnet && onChain.length > 0 && (
        <ul className="mt-3 grid gap-1 text-xs">
          {onChain.slice(0, 3).map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <span className="w-20 shrink-0 font-mono text-[#6b6a64]">{r.id}</span>
              <span className="w-14 shrink-0 font-semibold" style={{ color: r.answer === "allow" ? C.good : r.answer === "ask" ? "#8a5a00" : C.crit }}>{r.answer}</span>
              <span className="min-w-0 flex-1 truncate text-[#6b6a64]">{r.rule}{r.amount ? ` · ${r.amount} USDC` : ""}</span>
              <Ext href={txUrl(r.devnet!)}>{short(r.devnet!)}</Ext>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 border-t border-black/5 pt-3">
        {att ? (
          <div className="grid gap-1.5">
            <div className="text-sm font-medium">
              AMD SEV-SNP · GCP Confidential VM {att.instance} · {att.zone}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Tick ok={att.bound}>key bound to report</Tick>
              <Tick ok={att.amd.ok}>AMD signature chain verified</Tick>
              <Tick ok={att.google.ok}>Google identity verified</Tick>
            </div>
            <div className="text-xs text-[#6b6a64]">
              measurement <span className="font-mono text-[#1a1a1a]" title={att.measurement}>{short(att.measurement, 10)}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#9a9992]" title={s.teeError ?? undefined}>TEE: mock (VM unreachable)</p>
        )}
      </div>
    </Card>
  );
}

/** Run page: the devnet tx and TEE attestation behind this one run, as links. */
export function RunProof({ s, it }: { s: LiveSummary; it: Interaction }) {
  const rec = it.recordId ? s.ledger.find((r) => r.id === it.recordId) : undefined;
  if (!rec) return null;
  const tee = it.steps.find((x) => x.key === "tee");
  const sealed = tee?.rows?.some((r) => r.k === "measurement");
  const att = s.attestation;
  const tick = (ok: boolean, label: string) => (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${ok ? "bg-[#e3f2ea] text-[#1f6d4e]" : "bg-[#fde4e4] text-[#a32020]"}`}>{ok ? "✓" : "!"} {label}</span>
  );
  return (
    <Card title="On-chain and TEE proof" hint="This run's record, checkable by anyone">
      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-2xl border border-black/5 bg-[#f6f6f3] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#6b6a64]">Solana devnet</span>
            {rec.devnet ? tick(true, "on chain") : tick(false, "mock chain")}
          </div>
          <div className="mt-3 text-sm font-semibold">{rec.id} · <span style={{ color: rec.answer === "allow" ? C.good : rec.answer === "deny" ? C.crit : C.warn }}>{rec.answer}</span></div>
          {rec.devnet && rec.amount && rec.payee ? <div className="mt-1 text-xs text-[#6b6a64]">{(rec.amount * SOL_PER_USDC).toFixed(3)} SOL paid in the same tx (USDC stand-in)</div> : null}
          <dl className="mt-3 grid gap-1.5 text-xs">
            <Row k="record tx">{rec.devnet ? <Ext href={txUrl(rec.devnet)}>{short(rec.devnet, 8)}</Ext> : <span className="text-[#9a9992]">not on devnet</span>}</Row>
            {s.registryTx && <Row k="key registry"><Ext href={txUrl(s.registryTx)}>{short(s.registryTx)}</Ext></Row>}
            {s.devnetAddress && s.chain === "devnet" && <Row k="shop wallet"><Ext href={addrUrl(s.devnetAddress)}>{short(s.devnetAddress, 4)}</Ext></Row>}
          </dl>
        </section>
        <section className="rounded-2xl border border-black/5 bg-[#f6f6f3] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#6b6a64]">Sealed signer</span>
            {sealed ? tick(true, "AMD SEV-SNP") : tick(false, "mock")}
          </div>
          <div className="mt-3 text-sm font-semibold">{sealed && att ? `GCP Confidential VM · ${att.zone}` : "Local key (VM unreachable)"}</div>
          {sealed && att && (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {tick(att.bound, "key bound")}
                {tick(att.amd.ok, "AMD signed")}
                {tick(att.google.ok, "Google VM id")}
              </div>
              <dl className="mt-3 grid gap-1.5 text-xs">
                <Row k="measurement"><span className="font-mono" title={att.measurement}>{short(att.measurement, 10)}</span></Row>
                <Row k="signer key"><span className="font-mono" title={s.signer}>{short(s.signer, 8)}</span></Row>
              </dl>
            </>
          )}
        </section>
      </div>
    </Card>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-[#6b6a64]">{k}</dt>
      <dd className="ml-auto min-w-0 truncate text-right">{children}</dd>
    </div>
  );
}
