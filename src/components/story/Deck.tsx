"use client";
// Presenter deck at /story. Arrows / space / PageUp-Down move, G = all slides, N = speaker notes,
// F = full screen. The slide number lives in the URL hash so a refresh keeps your place.

import { useCallback, useEffect, useState } from "react";
import { LiveProvider, useLive } from "@/components/live/LiveProvider";
import { SLIDES } from "./slides";
import { Padlock } from "./parts";
import css from "./story.module.css";

export function Deck() {
  return (
    <LiveProvider>
      <DeckInner />
    </LiveProvider>
  );
}

function DeckInner() {
  const { s, act } = useLive();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [grid, setGrid] = useState(false);
  const [notes, setNotes] = useState(false);

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(SLIDES.length - 1, n));
    setI((cur) => {
      setDir(next >= cur ? 1 : -1);
      return next;
    });
    history.replaceState(null, "", `#${next + 1}`);
  }, []);

  useEffect(() => {
    const fromHash = () => {
      const n = Number(location.hash.slice(1)) - 1;
      if (n >= 0 && n < SLIDES.length) setI(n);
    };
    const t = setTimeout(fromHash, 0);
    window.addEventListener("hashchange", fromHash);
    return () => {
      clearTimeout(t);
      window.removeEventListener("hashchange", fromHash);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        go(i + 1);
      } else if (["ArrowLeft", "PageUp"].includes(e.key)) {
        e.preventDefault();
        go(i - 1);
      }
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(SLIDES.length - 1);
      else if (e.key.toLowerCase() === "g") setGrid((v) => !v);
      else if (e.key.toLowerCase() === "n") setNotes((v) => !v);
      else if (e.key.toLowerCase() === "f") void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
      else if (e.key === "Escape") setGrid(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, go]);

  const slide = SLIDES[i];
  const chapters = [...new Set(SLIDES.map((x) => x.chapter))];

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[#efeeea] text-[#1a1a1a]">
      {/* top bar: brand, chapters, live counters */}
      <header className="z-10 flex items-center gap-4 px-8 pt-5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-[#1a1a1a] text-white"><Padlock className="size-3.5" /></span>
          <span className="text-sm font-semibold tracking-tight">SealedAgent</span>
        </div>
        <nav className="ml-6 hidden gap-1 md:flex">
          {chapters.map((c) => {
            const first = SLIDES.findIndex((x) => x.chapter === c);
            const on = slide.chapter === c;
            return (
              <button key={c} onClick={() => go(first)} className={`rounded-full px-3 py-1 text-xs font-medium transition ${on ? "bg-[#1a1a1a] text-white" : "text-[#6b6a64] hover:bg-white"}`}>{c}</button>
            );
          })}
        </nav>
        {s && (
          <div className="ml-auto flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-medium shadow-sm"><i className="mr-1.5 inline-block size-2 rounded-full bg-[#d9531e]" />nook {s.nook.balance}</span>
            <span className="rounded-full bg-white px-3 py-1 font-medium shadow-sm"><i className="mr-1.5 inline-block size-2 rounded-full bg-[#1f8a63]" />ledge {s.ledge.balance}</span>
            {s.ledge.waiting > 0 && <a href="/live/approvals" target="live" className="rounded-full bg-[#fbb315] px-3 py-1 font-semibold">{s.ledge.waiting} to approve</a>}
          </div>
        )}
      </header>

      {/* the slide */}
      <main className="relative min-h-0 flex-1 overflow-y-auto px-[max(32px,6vw)] py-[3vh]">
        <div key={slide.id} className={`h-full ${dir > 0 ? css.inNext : css.inPrev}`}>{slide.body(s, act)}</div>
      </main>

      {/* bottom: progress + controls */}
      <footer className="z-10 flex items-center gap-4 px-8 pb-5">
        <div className="flex flex-1 gap-1">
          {SLIDES.map((x, n) => (
            <button key={x.id} onClick={() => go(n)} aria-label={`Slide ${n + 1}: ${x.title}`} className="group relative h-6 flex-1">
              <span className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full transition-colors ${n <= i ? "bg-[#1a1a1a]" : "bg-[#d6d5cf] group-hover:bg-[#b9b8b2]"}`} />
              <span className="pointer-events-none absolute bottom-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1a1a1a] px-2 py-1 text-[11px] text-white group-hover:block">{x.title}</span>
            </button>
          ))}
        </div>
        <span className="w-14 text-right font-mono text-xs tabular-nums text-[#6b6a64]">{i + 1} / {SLIDES.length}</span>
        <div className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
          <Btn label="Previous (←)" onClick={() => go(i - 1)}>←</Btn>
          <Btn label="All slides (G)" onClick={() => setGrid(true)}>▦</Btn>
          <Btn label="Notes (N)" onClick={() => setNotes((v) => !v)} on={notes}>✎</Btn>
          <Btn label="Next (→)" onClick={() => go(i + 1)} dark>→</Btn>
        </div>
      </footer>

      {/* speaker notes */}
      <aside className={`absolute bottom-20 right-8 z-20 w-[380px] rounded-[24px] bg-[#1a1a1a] p-5 text-[15px] leading-relaxed text-[#e8e7e2] shadow-2xl transition-all duration-300 ${notes ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        <div className="mb-2 flex items-center text-[11px] font-semibold uppercase tracking-wider text-white/50">Say this <span className="ml-auto">N to hide</span></div>
        {slide.notes}
        {SLIDES[i + 1] && <div className="mt-3 border-t border-white/10 pt-3 text-xs text-white/50">Next: {SLIDES[i + 1].title}</div>}
      </aside>

      {/* overview grid */}
      {grid && (
        <div className="absolute inset-0 z-30 overflow-y-auto bg-[#efeeea]/95 p-10 backdrop-blur" onClick={() => setGrid(false)}>
          <div className="mx-auto mb-6 flex max-w-6xl items-center"><h2 className="text-2xl font-semibold tracking-tight">All slides</h2><span className="ml-auto text-sm text-[#6b6a64]">Esc to close</span></div>
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 md:grid-cols-4">
            {SLIDES.map((x, n) => (
              <button key={x.id} onClick={() => { go(n); setGrid(false); }} className={`${css.pop} group aspect-[16/10] rounded-[22px] bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${n === i ? "ring-2 ring-[#1a1a1a]" : ""}`} style={{ animationDelay: `${n * 30}ms` }}>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9a9992]">{n + 1} · {x.chapter}</div>
                <div className="mt-2 text-[17px] font-semibold leading-tight tracking-tight">{x.title}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Btn({ children, onClick, label, dark, on }: { children: React.ReactNode; onClick: () => void; label: string; dark?: boolean; on?: boolean }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className={`grid size-9 place-items-center rounded-full text-sm font-semibold transition ${dark ? "bg-[#1a1a1a] text-white hover:bg-black" : on ? "bg-[#ecebe6]" : "hover:bg-[#f1f0ec]"}`}>
      {children}
    </button>
  );
}
