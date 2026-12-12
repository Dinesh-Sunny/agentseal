"use client";

// Public checker: paste a record id (or open /verify?id=rec-001). Reads the id from the URL
// on mount instead of useSearchParams, so no Suspense boundary is needed.

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { Checks } from "@/components/Checks";
import type { Check, DecisionRecord } from "@/lib/types";

export default function VerifyPage() {
  const [id, setId] = useState("");
  const [v, setV] = useState<{ record: DecisionRecord; checks: Check[] } | null>(null);
  const [error, setError] = useState("");

  function show(recordId: string, r: Awaited<ReturnType<typeof api.verify>>) {
    setId(recordId);
    if (r.ok && r.record && r.checks) { setV({ record: r.record, checks: r.checks }); setError(""); }
    else { setV(null); setError(r.reason ?? "Not found."); }
  }

  async function check(recordId: string) {
    const clean = recordId.trim();
    show(clean, await api.verify(clean));
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("id");
    if (q) api.verify(q).then((r) => show(q, r)); // state is set in the callback, not in the effect body
  }, []);

  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="text-lg font-semibold">SealedAgent checker</h1>
      <p className="mt-1 text-sm text-neutral-500">Anyone can verify any decision an agent made.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (!id.trim()) { setError("Enter a record id first."); return; } check(id); }} className="mt-4 flex gap-2">
        <input value={id} onChange={(e) => { setId(e.target.value); setError(""); }} placeholder="rec-001" className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm" />
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">Verify</button>
      </form>
      {error && <p className="mt-2 text-[13px] text-rose-600">{error}</p>}
      {v && <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4"><Checks record={v.record} checks={v.checks} /></div>}
    </main>
  );
}
