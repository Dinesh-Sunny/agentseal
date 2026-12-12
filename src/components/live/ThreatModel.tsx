"use client";
// Where data flows and which trust boundary it crosses. Our own build of the pattern from affectUI's
// Threat Model docs (node cards in boundaries, flows with a midpoint square: lock = protected,
// warning = risky, a request traced along the flows, click a node or flow for details).

import { useEffect, useState } from "react";
import { C } from "./palette";

type Node = { id: string; label: string; sub: string; x: number; y: number; boundary: string };
type Flow = { id: string; from: string; to: string; data: string; safe: boolean; note: string };

const NODES: Node[] = [
  { id: "chat", label: "Customer chat", sub: "anyone can type", x: 70, y: 70, boundary: "untrusted" },
  { id: "reviews", label: "Reviews / email", sub: "anyone can write", x: 70, y: 200, boundary: "untrusted" },
  { id: "ollie", label: "Ollie (model)", sub: "can only ASK", x: 300, y: 135, boundary: "app" },
  { id: "orders", label: "Order records", sub: "trusted source", x: 300, y: 260, boundary: "app" },
  { id: "guardian", label: "Guardian rules", sub: "R1 - R9", x: 530, y: 90, boundary: "tee" },
  { id: "key", label: "Wallet key", sub: "sealed, never leaves", x: 530, y: 210, boundary: "tee" },
  { id: "solana", label: "Solana", sub: "record + payment", x: 760, y: 150, boundary: "public" },
];
const BOUND: Record<string, { label: string; x: number; y: number; w: number; h: number; tint: string }> = {
  untrusted: { label: "Untrusted text", x: 10, y: 20, w: 200, h: 250, tint: "#fdf1f1" },
  app: { label: "Shop app", x: 235, y: 85, w: 200, h: 245, tint: "#f6f6f3" },
  tee: { label: "TEE (sealed)", x: 460, y: 40, w: 200, h: 240, tint: "#eef6f1" },
  public: { label: "Public chain", x: 690, y: 100, w: 240, h: 110, tint: "#eef3fb" },
};
const FLOWS: Flow[] = [
  { id: "f1", from: "chat", to: "ollie", data: "message text", safe: false, note: "Untrusted: may contain a fake wallet. Tagged source=chat, can't decide payees." },
  { id: "f2", from: "reviews", to: "ollie", data: "review text", safe: false, note: "Untrusted: may contain fake 'owner approved' orders. Tagged source=review." },
  { id: "f3", from: "ollie", to: "guardian", data: "tool request + tags", safe: true, note: "Ollie asks; every value carries where it came from." },
  { id: "f4", from: "orders", to: "guardian", data: "payer wallet, amount", safe: true, note: "The only source allowed to decide who gets paid." },
  { id: "f5", from: "guardian", to: "key", data: "allow / deny / ask", safe: true, note: "Key signs only what the rules allowed." },
  { id: "f6", from: "key", to: "solana", data: "signed record + tx", safe: true, note: "Public: anyone can check the signature and policy hash." },
];
const W = 150, H = 56;
const at = (id: string) => NODES.find((n) => n.id === id)!;

export function ThreatModel() {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const order = ["f1", "f3", "f4", "f5", "f6"];
  useEffect(() => {
    if (open) return;
    const id = setInterval(() => setStep((v) => (v + 1) % order.length), 1300);
    return () => clearInterval(id);
  }, [open, order.length]);
  const active = order[step];
  const sel = FLOWS.find((f) => f.id === open) ?? null;
  const selNode = NODES.find((n) => n.id === open) ?? null;

  return (
    <div className="relative">
      <svg viewBox="0 0 940 340" className="w-full" role="img" aria-label="SealedAgent data flows and trust boundaries">
        {Object.values(BOUND).map((b) => (
          <g key={b.label}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={18} fill={b.tint} />
            <text x={b.x + 12} y={b.y + 18} fontSize={11} fontWeight={600} fill="#6b6a64">{b.label}</text>
          </g>
        ))}
        {FLOWS.map((f) => {
          const a = at(f.from), b = at(f.to);
          const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          const on = f.id === active;
          return (
            <g key={f.id} className="cursor-pointer" onClick={() => setOpen(f.id)}>
              <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={on ? "#1a1a1a" : f.safe ? "#9fc9b2" : "#efaaaa"} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={f.safe ? undefined : "5 4"} style={{ transition: "stroke .3s" }} />
              {on && <circle key={step} r={4} fill="#1a1a1a"><animateMotion dur="1.2s" repeatCount="1" fill="freeze" path={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} /></circle>}
              <rect x={mx - 10} y={my - 10} width={20} height={20} rx={6} fill="#fff" stroke={f.safe ? C.good : C.crit} />
              <text x={mx} y={my + 4} fontSize={11} textAnchor="middle" fill={f.safe ? C.good : C.crit}>{f.safe ? "🔒" : "!"}</text>
              <title>{f.data}</title>
            </g>
          );
        })}
        {NODES.map((n) => (
          <g key={n.id} className="cursor-pointer" onClick={() => setOpen(n.id)}>
            <rect x={n.x} y={n.y} width={W} height={H} rx={14} fill="#fff" stroke={open === n.id ? "#1a1a1a" : "#e6e5df"} />
            <text x={n.x + 14} y={n.y + 24} fontSize={13} fontWeight={600} fill="#1a1a1a">{n.label}</text>
            <text x={n.x + 14} y={n.y + 42} fontSize={11} fill="#6b6a64">{n.sub}</text>
          </g>
        ))}
      </svg>
      {(sel || selNode) && (
        <div className="absolute bottom-2 left-2 max-w-sm rounded-2xl bg-white p-4 text-sm shadow-xl" role="dialog" onKeyDown={(e) => e.key === "Escape" && setOpen(null)}>
          <button onClick={() => setOpen(null)} className="float-right text-[#9a9992]" aria-label="Close">✕</button>
          {sel ? (
            <>
              <div className="font-semibold">{at(sel.from).label} → {at(sel.to).label}</div>
              <div className="mt-1 text-xs text-[#6b6a64]">carries: {sel.data}</div>
              <p className="mt-2 text-[13px]" style={{ color: sel.safe ? "#0b6b1d" : "#a32020" }}>{sel.safe ? "✓ " : "! "}{sel.note}</p>
            </>
          ) : selNode && (
            <>
              <div className="font-semibold">{selNode.label}</div>
              <div className="text-xs text-[#6b6a64]">{BOUND[selNode.boundary].label} · {selNode.sub}</div>
              <ul className="mt-2 grid gap-1 text-xs">
                {FLOWS.filter((f) => f.from === selNode.id || f.to === selNode.id).map((f) => (
                  <li key={f.id}>{f.from === selNode.id ? "out" : "in"}: {f.data} {f.safe ? "🔒" : "!"}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
