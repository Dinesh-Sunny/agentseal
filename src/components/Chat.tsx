"use client";

// Left panel: Mugshot's support chat + the demo driver (one button per moment, in demo order).

import { useEffect, useRef } from "react";
import { MOMENTS } from "@/lib/fixtures";
import type { ChatMessage } from "@/lib/types";

export function Chat(props: { chat: ChatMessage[]; done: Set<number>; busy: boolean; onRun: (n: number) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" }); // newer browsers return a Promise here, so never return it
  }, [props.chat.length]);

  return (
    <section className="flex min-h-0 flex-col rounded-xl border border-neutral-200 bg-white">
      <h2 className="border-b border-neutral-100 px-4 py-3 text-sm font-semibold">Mugshot support · Ollie</h2>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {props.chat.length === 0 && <p className="text-sm text-neutral-400">Run a moment below to start the demo.</p>}
        {props.chat.map((m) => (
          <div key={m.id} className={m.from === "ollie" ? "flex justify-end" : "flex"}>
            <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.from === "ollie" ? "bg-neutral-900 text-white" : m.from === "system" ? "bg-amber-50 text-amber-900" : "bg-neutral-100"}`}>
              <div className={`mb-0.5 text-[11px] ${m.from === "ollie" ? "text-neutral-400" : "text-neutral-500"}`}>{m.name}</div>
              {m.text}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="border-t border-neutral-100 p-3">
        <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-400">Demo moments</div>
        <div className="grid grid-cols-2 gap-2">
          {MOMENTS.map((m) => (
            <button
              key={m.n}
              disabled={props.busy || props.done.has(m.n)}
              onClick={() => props.onRun(m.n)}
              className={`rounded-lg border px-2 py-1.5 text-left text-xs ${props.done.has(m.n) ? "border-neutral-100 text-neutral-400" : "border-neutral-200 hover:bg-neutral-50"}`}
            >
              <span className="mr-1 font-semibold">{m.n}</span>
              {m.title}
              {props.done.has(m.n) && " ✓"}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
