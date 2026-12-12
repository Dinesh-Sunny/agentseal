// One POST endpoint for the demo screen. POST only: with Cache Components on, a GET
// handler that reads no request data can be prerendered at build (see NOTES.md).

import { z } from "zod";
import { approve, runMoment } from "@/lib/engine/run";
import { resetState, snapshot, state } from "@/lib/engine/state";
import { verifyRecord } from "@/lib/engine/verify";
import { verifyAgent } from "@/lib/passport/passport";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("state") }),
  z.object({ action: z.literal("run"), moment: z.number().int().min(1).max(6) }),
  z.object({ action: z.literal("approve"), recordId: z.string() }),
  z.object({ action: z.literal("reset"), mode: z.enum(["sealed", "plain"]) }),
  z.object({ action: z.literal("verify"), recordId: z.string() }),
  z.object({ action: z.literal("passport"), agent: z.string() }),
]);

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, reason: "Bad request." }, { status: 400 });
  const b = parsed.data;

  switch (b.action) {
    case "state":
      return Response.json({ ok: true, state: snapshot(state()) });
    case "reset":
      return Response.json({ ok: true, state: snapshot(resetState(b.mode)) });
    case "run": {
      const r = runMoment(b.moment);
      return Response.json({ ...r, state: snapshot() });
    }
    case "approve": {
      const r = approve(b.recordId);
      return Response.json({ ...r, state: snapshot() });
    }
    case "verify": {
      const v = verifyRecord(b.recordId);
      return v ? Response.json({ ok: true, ...v }) : Response.json({ ok: false, reason: "No record with that id." });
    }
    case "passport":
      return Response.json({ ok: true, passport: verifyAgent(b.agent) });
  }
}
