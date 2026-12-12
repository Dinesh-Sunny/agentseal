"use client";

// The published Framer shop shown full screen, with our own "Chat with us" button on top.
// Simplest integration: no Framer edits; the button opens our full-screen chat.

import s from "./chat.module.css";
import { SHOPS, type ShopId } from "./script";

const FRAMER_URL: Record<ShopId, string> = {
  nook: "https://warmhearted-products-544596.framer.app",
  ledge: "https://chartreuse-evidence-535519.framer.app",
};

export function ShopFrame({ shopId }: { shopId: ShopId }) {
  const shop = SHOPS[shopId];
  return (
    <div className="fixed inset-0 overflow-hidden">
      {/* The iframe runs 64px taller than the screen, so Framer's bottom-corner "Made in Framer" badge sits off-screen. */}
      <iframe src={FRAMER_URL[shopId]} title={`${shop.name} shop`} className="w-full border-0" style={{ height: "calc(100% + 64px)" }} />
      <a
        href={`/chat/${shopId}`}
        className={`${s.lift} ${s.pop} fixed bottom-16 right-6 flex h-14 items-center gap-2.5 rounded-full pl-4 pr-5 text-[15px] font-medium text-white shadow-[0_12px_30px_rgba(0,0,0,0.18)]`}
        style={{ background: shop.accent }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5h16v11H8l-4 4V5z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        Chat with Ollie
      </a>
    </div>
  );
}
