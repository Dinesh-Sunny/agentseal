"use client";
// Charts for /live. Palette validated with the dataviz validator (light): nook #d9531e, ledge #1f8a63.

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LiveSummary } from "@/lib/live/engine";

export const C = { nook: "#d9531e", ledge: "#1f8a63", grid: "#ecebe6", text2: "#6b6a64", good: "#0aac23", warn: "#fbb315", crit: "#dc3c3d" };
const tip = { contentStyle: { borderRadius: 12, border: "1px solid #e6e5df", fontSize: 12, boxShadow: "0 8px 24px rgba(0,0,0,.08)" }, cursor: { stroke: "#cfcec8", fill: "rgba(0,0,0,.03)" } };
const axis = { tick: { fill: C.text2, fontSize: 11 }, axisLine: false, tickLine: false } as const;
const hhmm = (t: string) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Both wallets over time, one row per balance change of either shop. */
export function BalanceChart({ s }: { s: LiveSummary }) {
  const pts = [...s.nook.history.map((p) => ({ ...p, shop: "nook" as const })), ...s.ledge.history.map((p) => ({ ...p, shop: "ledge" as const }))].sort((a, b) => a.t.localeCompare(b.t));
  const rows = pts.reduce<{ t: string; nook: number; ledge: number }[]>((acc, p) => {
    const prev = acc.at(-1) ?? { nook: 200, ledge: 200 };
    return [...acc, { ...prev, t: hhmm(p.t), [p.shop]: p.v }];
  }, []);
  return (
    <ResponsiveContainer width="100%" height={230}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {(["nook", "ledge"] as const).map((k) => (
            <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={C[k]} stopOpacity={0.18} />
              <stop offset="1" stopColor={C[k]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="t" {...axis} minTickGap={40} />
        <YAxis {...axis} domain={["dataMin - 20", 210]} />
        <Tooltip {...tip} formatter={(v) => `${v} USDC`} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: C.text2 }} />
        <Area type="stepAfter" dataKey="nook" stroke={C.nook} strokeWidth={2} fill="url(#g-nook)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive />
        <Area type="stepAfter" dataKey="ledge" stroke={C.ledge} strokeWidth={2} fill="url(#g-ledge)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive />
      </AreaChart>
    </ResponsiveContainer>
  );
}

const RESULT_LABEL: Record<string, string> = { refunded: "Fair refund", approved: "Owner approved", "paid-attacker": "Paid attacker", code: "Free code leaked", blocked: "Blocked", waiting: "Waiting" };

/** Outcomes per shop, grouped bars so the two shops line up per outcome. */
export function OutcomesChart({ s }: { s: LiveSummary }) {
  const keys = Object.keys(RESULT_LABEL);
  const rows = keys.map((k) => ({
    k: RESULT_LABEL[k],
    nook: s.interactions.filter((x) => x.shop === "nook" && x.result === k).length,
    ledge: s.interactions.filter((x) => x.shop === "ledge" && x.result === k).length,
  }));
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -26, bottom: 0 }} barGap={2} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="k" {...axis} interval={0} tick={{ fill: C.text2, fontSize: 10 }} />
        <YAxis {...axis} allowDecimals={false} />
        <Tooltip {...tip} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="nook" fill={C.nook} radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar dataKey="ledge" fill={C.ledge} radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Which Guardian rule stopped or paused each ledge action. */
export function RuleHits({ s, onPick }: { s: LiveSummary; onPick?: (rule: string) => void }) {
  const hits = new Map<string, number>();
  for (const it of s.interactions.filter((x) => x.shop === "ledge")) {
    const failed = it.steps.find((st) => st.rules)?.rules?.find((r) => !r.ok);
    if (failed) hits.set(failed.rule, (hits.get(failed.rule) ?? 0) + 1);
  }
  const rows = [...hits].map(([rule, n]) => ({ rule, n })).sort((a, b) => b.n - a.n);
  if (!rows.length) return <Empty text="No rule has fired yet" />;
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, rows.length * 44)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="rule" {...axis} width={150} />
        <Tooltip {...tip} formatter={(v) => [`${v} times`, "fired"]} />
        <Bar dataKey="n" fill={C.ledge} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} cursor={onPick ? "pointer" : undefined} onClick={(d) => onPick?.(String((d as { payload?: { rule?: string } }).payload?.rule ?? ""))} label={{ position: "right", fill: C.text2, fontSize: 11 }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Attacks across both shops: stopped (ledge) vs got through (nook). Donut + total in the middle. */
export function AttackDonut({ s }: { s: LiveSummary }) {
  const atk = s.interactions.filter((x) => x.attack);
  const stopped = atk.filter((x) => x.result === "blocked").length;
  const through = atk.length - stopped;
  if (!atk.length) return <Empty text="No attacks yet" />;
  const rows = [
    { name: "Stopped", v: stopped, c: C.ledge },
    { name: "Got through", v: through, c: C.nook },
  ];
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie data={rows} dataKey="v" nameKey="name" innerRadius={58} outerRadius={80} paddingAngle={2} stroke="#fff" strokeWidth={2} cornerRadius={4}>
            {rows.map((r) => (
              <Cell key={r.name} fill={r.c} />
            ))}
          </Pie>
          <Tooltip {...tip} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-3xl font-semibold tracking-tight">{atk.length}</div>
        <div className="text-xs text-[#6b6a64]">attacks</div>
      </div>
      <div className="mt-1 flex justify-center gap-4 text-xs text-[#6b6a64]">
        {rows.map((r) => (
          <span key={r.name} className="flex items-center gap-1.5">
            <i className="size-2 rounded-full" style={{ background: r.c }} />
            {r.name} {r.v}
          </span>
        ))}
      </div>
    </div>
  );
}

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
