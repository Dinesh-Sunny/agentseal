// Live agent endpoint for the shop chats and the /live dashboard. POST only (see NOTES.md).

import { z } from "zod";
import { approve, deny, handle, live, proposeCap, resetLive, summary, verify } from "@/lib/live/engine";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), shop: z.enum(["nook", "ledge"]), text: z.string().min(1).max(500) }),
  z.object({ action: z.literal("summary") }),
  z.object({ action: z.literal("approve"), interactionId: z.string() }),
  z.object({ action: z.literal("deny"), interactionId: z.string() }),
  z.object({ action: z.literal("status"), interactionId: z.string() }),
  z.object({ action: z.literal("propose"), cap: z.number().int().min(0).max(100), delaySec: z.number().int().min(5).max(600).optional() }),
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("verify"), recordId: z.string() }),
]);

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, reason: "Bad request." }, { status: 400 });
  const b = parsed.data;
  switch (b.action) {
    case "send":
      return Response.json({ ok: true, interaction: handle(b.shop, b.text) });
    case "summary":
      return Response.json({ ok: true, summary: summary() });
    case "approve": {
      const it = approve(b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Nothing waiting with that id." });
    }
    case "deny": {
      const it = deny(b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Nothing waiting with that id." });
    }
    case "propose":
      return Response.json({ ok: true, pending: proposeCap(b.cap, b.delaySec) });
    case "status": {
      const it = live().interactions.find((x) => x.id === b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Not found." });
    }
    case "verify":
      return Response.json({ ok: true, checks: verify(b.recordId) });
    case "reset":
      resetLive();
      return Response.json({ ok: true });
  }
}
