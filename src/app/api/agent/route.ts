// Live agent endpoint for the shop chats and the /live dashboard. POST only (see NOTES.md).

import { createHash } from "node:crypto";
import { z } from "zod";
import { devnetAddress, devnetBalance } from "@/lib/chain/devnet";
import { approve, deny, handle, live, proposeCap, resetLive, setBrain, setPaused, summary, verify } from "@/lib/live/engine";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), shop: z.enum(["nook", "ledge"]), text: z.string().min(1).max(500), customer: z.enum(["guest", "sam", "priya", "dana"]).optional() }),
  z.object({ action: z.literal("summary"), etag: z.string().optional() }),
  z.object({ action: z.literal("approve"), interactionId: z.string() }),
  z.object({ action: z.literal("deny"), interactionId: z.string() }),
  z.object({ action: z.literal("status"), interactionId: z.string() }),
  z.object({ action: z.literal("propose"), cap: z.number().int().min(0).max(100), delaySec: z.number().int().min(5).max(600).optional() }),
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("brain"), mode: z.enum(["claude", "scripted"]) }),
  z.object({ action: z.literal("verify"), recordId: z.string() }),
  z.object({ action: z.literal("wallet") }),
  z.object({ action: z.literal("pause"), on: z.boolean() }),
  z.object({ action: z.literal("verifyAgent") }),
]);

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, reason: "Bad request." }, { status: 400 });
  const b = parsed.data;
  switch (b.action) {
    case "send":
      return Response.json({ ok: true, interaction: await handle(b.shop, b.text, b.customer) });
    case "summary": {
      // The dashboard polls every second; send the full summary only when it changed.
      const json = JSON.stringify(await summary());
      const etag = createHash("sha1").update(json).digest("base64url");
      if (b.etag === etag) return Response.json({ ok: true, same: true, etag });
      return new Response(`{"ok":true,"etag":"${etag}","summary":${json}}`, { headers: { "content-type": "application/json" } });
    }
    case "approve": {
      const it = await approve(b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Nothing waiting with that id." });
    }
    case "deny": {
      const it = await deny(b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Nothing waiting with that id." });
    }
    case "propose":
      return Response.json({ ok: true, pending: await proposeCap(b.cap, b.delaySec) });
    case "status": {
      const it = live().interactions.find((x) => x.id === b.interactionId);
      return it ? Response.json({ ok: true, interaction: it }) : Response.json({ ok: false, reason: "Not found." });
    }
    case "pause":
      setPaused(b.on);
      return Response.json({ ok: true });
    case "verifyAgent": {
      // The Agent Passport: what another app checks before trusting Ollie.
      const s = await summary();
      return Response.json({ ok: true, agent: "ollie@ledge", signer: s.signer, sealed: s.passport.sealed, tee: s.tee, codeHash: s.passport.codeHash, policyHash: s.policyHash, records: s.ledge.records, denials: s.passport.denials, aibomHash: s.passport.aibomHash, registryTx: s.registryTx ?? null, devnetWallet: s.devnetAddress });
    }
    case "wallet":
      return Response.json({ ok: true, address: await devnetAddress(), balance: await devnetBalance() });
    case "verify":
      return Response.json({ ok: true, checks: verify(b.recordId) });
    case "brain":
      setBrain(b.mode);
      return Response.json({ ok: true });
    case "reset":
      resetLive();
      return Response.json({ ok: true });
  }
}
