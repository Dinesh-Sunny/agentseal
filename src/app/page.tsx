import Link from "next/link";

// Front door: one place to reach every part of the demo.
const PARTS = [
  { href: "/story", title: "Story deck", body: "The 5-minute pitch, with every scene running live.", tag: "Start here", color: "#1a1a1a" },
  { href: "/shop/nook", title: "nook", body: "A Bristol shop whose AI agent has no protection.", tag: "Unprotected", color: "#d9531e" },
  { href: "/shop/ledge", title: "ledge", body: "The same shop in London, with AgentSeal in front of the agent.", tag: "AgentSeal", color: "#2f5d50" },
  { href: "/live", title: "Live dashboard", body: "Maya's view: every chat, rule, approval and proof.", tag: "Owner", color: "#1f8a63" },
  { href: "/live/proof", title: "Proof", body: "Verify any record on Solana devnet and see the AMD SEV-SNP signer.", tag: "Anyone can check", color: "#257de0" },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-center gap-10 px-6 py-16 text-[#1a1a1a]">
      <header className="grid gap-4">
        <span className="w-fit rounded-full border border-black/10 bg-white px-3 py-1 text-xs font-semibold text-[#55544f]">ComputeWorks · Track 3 · Verifiable AI Agents on Solana</span>
        <h1 className="text-5xl font-semibold tracking-tight md:text-6xl">AgentSeal</h1>
        <p className="max-w-2xl text-lg text-[#55544f]">The seal that protects AI agents that touch money. Text can ask. Only records decide who gets paid.</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PARTS.map((p) => (
          <Link key={p.href} href={p.href} className="group grid gap-3 rounded-[28px] bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: p.color }}>{p.tag}</span>
            <span className="text-xl font-semibold">{p.title}</span>
            <span className="text-sm text-[#6b6a64]">{p.body}</span>
            <span className="text-sm font-semibold text-[#257de0] group-hover:underline">Open →</span>
          </Link>
        ))}
      </section>
      <footer className="text-xs text-[#9a9992]">
        Real Claude plans, public rules decide, a key sealed in a GCP Confidential VM signs, Solana devnet records. <Link href="/classic" className="underline">Classic 3-panel demo</Link>
      </footer>
    </main>
  );
}
