// Palette and tiny chart-free pieces, split from charts.tsx so pages that only need colours don't load recharts.

export const C = { nook: "#d9531e", ledge: "#1f8a63", grid: "#ecebe6", text2: "#6b6a64", good: "#0aac23", warn: "#fbb315", crit: "#dc3c3d" };

/** Spend against the daily cap (R8) for ledge, a simple meter. */
export function CapMeter({ spent, cap }: { spent: number; cap: number }) {
  const pct = Math.min(100, (spent / cap) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-[#6b6a64]">Paid out today</span>
        <span className="font-medium tabular-nums">
          {spent} / {cap} USDC
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ecebe6]">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: C.ledge }} />
      </div>
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="flex h-32 items-center justify-center rounded-2xl border border-dashed border-[#dcdbd5] text-sm text-[#9a9992]">{text}</div>;
}
