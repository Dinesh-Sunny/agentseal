"use client";
// Sidebar + top bar shared by every /live page. Badges show what needs attention.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NotificationStack, type Notice } from "@/components/aui/notification-stack";
import { useLive } from "./LiveProvider";
import { C } from "./palette";
import css from "./live.module.css";

const NAV = [
  { href: "/live", label: "Overview", icon: "M4 13h6V4H4zm10 7h6V11h-6zM4 20h6v-4H4zm10-11h6V4h-6z" },
  { href: "/live/inbox", label: "Inbox", icon: "M4 13l2.5-7h11L20 13M4 13v6h16v-6M4 13h5l1 2h4l1-2h5" },
  { href: "/live/approvals", label: "Approvals", icon: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4" },
  { href: "/live/policy", label: "Policy", icon: "M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h4" },
  { href: "/live/proof", label: "Proof", icon: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { s, act } = useLive();
  const waiting = s?.ledge.waiting ?? 0;
  const notices = useNotices();
  const active = (href: string) => (href === "/live" ? path === "/live" : path.startsWith(href) || (href === "/live/inbox" && path.startsWith("/live/run")));

  return (
    <div className="min-h-dvh bg-[#efeeea] text-[#1a1a1a] lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-black/5 p-4 lg:flex">
        <Link href="/live" className="mb-5 flex items-center gap-2.5 px-2 pt-1">
          <span className="grid size-8 place-items-center rounded-xl bg-[#1a1a1a] text-white">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </span>
          <span className="text-[15px] font-semibold tracking-tight">AgentSeal</span>
        </Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition ${active(n.href) ? "bg-white shadow-sm" : "text-[#55544f] hover:bg-white/60"}`}>
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={n.icon} /></svg>
            {n.label}
            {n.href === "/live/approvals" && waiting > 0 && <span className={`ml-auto rounded-full px-2 py-px text-[11px] font-bold text-[#1a1a1a] ${css.pulse}`} style={{ background: C.warn }}>{waiting}</span>}
            {n.href === "/live/inbox" && s && <span className="ml-auto text-[11px] tabular-nums text-[#9a9992]">{s.interactions.length}</span>}
          </Link>
        ))}
        <div className="mt-auto grid gap-2 rounded-2xl bg-white/70 p-3 text-xs">
          <div className="font-semibold">The shops</div>
          <a href="/shop/nook" target="_blank" className="flex items-center gap-2 text-[#55544f] hover:text-black"><i className="size-2 rounded-full" style={{ background: C.nook }} />nook - unprotected</a>
          <a href="/shop/ledge" target="_blank" className="flex items-center gap-2 text-[#55544f] hover:text-black"><i className="size-2 rounded-full" style={{ background: C.ledge }} />ledge - AgentSeal</a>
          <button onClick={() => act({ action: "reset" })} className="mt-1 rounded-full bg-[#1a1a1a] py-1.5 font-medium text-white hover:bg-black">Reset demo</button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-black/5 bg-[#efeeea]/85 px-6 py-3 backdrop-blur">
          <span className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium shadow-sm">
            <i className={`size-1.5 rounded-full bg-[#dc3c3d] ${css.live}`} /> Live
          </span>
          <nav className="flex gap-1 lg:hidden">
            {NAV.map((n) => <Link key={n.href} href={n.href} className={`rounded-full px-2.5 py-1 text-xs ${active(n.href) ? "bg-white" : ""}`}>{n.label}</Link>)}
          </nav>
          {s?.paused && <a href="/live/policy" className="rounded-full bg-[#dc3c3d] px-2.5 py-1 text-xs font-semibold text-white">Money actions paused</a>}
          <div className="ml-auto flex gap-2 text-xs">
            {s && (
              <span className="flex items-center gap-1 rounded-full bg-white p-0.5 shadow-sm" title={s.brain.available ? "Who plans Ollie's actions" : "No model key set - Ollie uses the script"}>
                <span className="pl-2 pr-1 text-[#6b6a64]">Ollie</span>
                {(["claude", "scripted"] as const).map((m) => (
                  <button key={m} onClick={() => act({ action: "brain", mode: m })} disabled={m === "claude" && !s.brain.available}
                    className={`rounded-full px-2.5 py-0.5 font-medium transition disabled:opacity-40 ${s.brain.mode === m && (m === "scripted" || s.brain.available) ? "bg-[#1a1a1a] text-white" : "text-[#55544f] hover:bg-[#f1f0ec]"}`}>
                    {m === "claude" ? "Claude" : "Script"}
                  </button>
                ))}
              </span>
            )}
            <Link href="/live/proof" title={s?.attestation ? `GCP Confidential VM ${s.attestation.instance} (${s.attestation.zone}) · AMD report ${s.attestation.amd.ok ? "verified" : "not verified"}` : s?.teeError ?? "Local mock signer"} className={`rounded-full border px-2.5 py-1 font-medium ${s?.attestation ? "border-[#1f8a63]/30 bg-[#e3f2ea] text-[#1f6d4e]" : "border-black/10 text-[#6b6a64]"} hover:border-black/30`}>{s?.attestation ? "TEE: AMD SEV-SNP" : "TEE: MOCK"}</Link>
            {s?.chain === "devnet" && s.devnetAddress ? (
              <a href={`https://explorer.solana.com/address/${s.devnetAddress}?cluster=devnet`} target="_blank" rel="noreferrer" title="Shop wallet on Solana Explorer - every tx it sent" className="rounded-full border border-[#1f8a63]/30 bg-[#e3f2ea] px-2.5 py-1 font-medium text-[#1f6d4e] hover:border-[#1f8a63]/60">Chain: Solana devnet ↗</a>
            ) : (
              <span className="rounded-full border border-black/10 px-2.5 py-1 font-medium text-[#6b6a64]">{s?.chain === "devnet" ? "Chain: Solana devnet" : "Chain: MOCK devnet"}</span>
            )}
          </div>
        </header>
        <main className="mx-auto grid max-w-[1400px] gap-5 px-6 py-6">{children}</main>
      </div>

      {notices.list.length > 0 && (
        <div className="fixed bottom-5 right-5 z-30 w-[340px]">
          <NotificationStack notices={notices.list} onDismiss={(n) => notices.dismiss(n.id)} />
        </div>
      )}
    </div>
  );
}

/** New attacks and approval requests pop up as notices (affectUI Notification Stack). */
function useNotices() {
  const { s } = useLive();
  const seen = useRef<Set<string> | null>(null);
  const [list, setList] = useState<Notice[]>([]);
  useEffect(() => {
    if (!s) return;
    if (!seen.current) {
      seen.current = new Set(s.interactions.map((x) => x.id));
      return;
    }
    const fresh = s.interactions.filter((x) => !seen.current!.has(x.id));
    fresh.forEach((x) => seen.current!.add(x.id));
    const add: Notice[] = fresh
      .filter((x) => x.attack || x.result === "waiting")
      .map((x) => ({
        id: x.id,
        badge: x.shop,
        pattern: x.result === "waiting" ? "rays" : x.result === "blocked" ? "grid" : "orbit",
        title: x.result === "waiting" ? `Approve ${x.amount} USDC?` : x.result === "blocked" ? "Attack blocked" : x.result === "code" ? "Free code leaked" : `Paid an attacker ${x.amount} USDC`,
        text: x.text,
        action: { label: x.result === "waiting" ? "Review" : "Open run", href: x.result === "waiting" ? "/live/approvals" : `/live/run/${x.id}` },
      }));
    if (add.length) setTimeout(() => setList((l) => [...add.reverse(), ...l].slice(0, 5)), 0);
  }, [s]);
  return { list, dismiss: (id: string) => setList((l) => l.filter((n) => n.id !== id)) };
}
