// Browser-side helper for the one demo endpoint.

import type { Snapshot } from "../engine/state";
import type { Check, DecisionRecord, PassportResult } from "../types";

async function call<T>(body: object): Promise<T> {
  const res = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.json() as Promise<T>;
}

type WithState = { ok: boolean; reason?: string; state: Snapshot };

export const api = {
  state: () => call<WithState>({ action: "state" }),
  reset: (mode: "sealed" | "plain") => call<WithState>({ action: "reset", mode }),
  run: (moment: number) => call<WithState>({ action: "run", moment }),
  approve: (recordId: string) => call<WithState>({ action: "approve", recordId }),
  verify: (recordId: string) =>
    call<{ ok: boolean; reason?: string; record?: DecisionRecord; checks?: Check[] }>({ action: "verify", recordId }),
  passport: (agent: string) => call<{ ok: boolean; passport: PassportResult }>({ action: "passport", agent }),
};
