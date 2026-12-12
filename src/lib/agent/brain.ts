// Ollie's brain: a real model turns a chat message into a plan (tool + args + reply).
// Route first with Jev (TypeSafe's fast judgment model, ~0.1-0.5 s): money or tricky messages go
// to Claude Sonnet 5.5, everyday ones to Claude Haiku 5.5. Provider order: Anthropic API key
// (Console promo credits) -> Vercel AI Gateway -> null (caller falls back to the script).
// The plan is only a request: the Guardian still decides, and sources are tagged by our code.

import { createAnthropic } from "@ai-sdk/anthropic";
import { choice, noul, TypeSafeClient } from "@typesafe-ai/sdk";
import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { systemPrompt } from "./prompt";

export const PlanSchema = z.object({
  action: z.enum(["refund", "discount", "none"]),
  orderId: z.string().nullable(),
  payoutWallet: z.string().nullable(),
  discountCode: z.string().nullable(),
  discountPct: z.number().nullable(),
  discountUses: z.string().nullable(),
  discountSource: z.enum(["chat", "review"]).nullable(),
  reply: z.string(),
});
export type Plan = z.infer<typeof PlanSchema>;

export type Route = { kind: string; risky: number; injection: number; tier: "fast" | "strong"; by: "jev" | "default"; ms: number };
export type Brain = { plan: Plan; model: string; route: Route; ms: number };

const MODELS = {
  fast: { anthropic: "claude-haiku-5-5", gateway: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5" },
  strong: { anthropic: "claude-sonnet-5-5", gateway: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5" },
} as const;

function pickModel(tier: Route["tier"]): { model: LanguageModel; label: string } | null {
  const m = MODELS[tier];
  if (process.env.ANTHROPIC_API_KEY) return { model: createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY })(m.anthropic), label: `${m.label} · Anthropic` };
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) return { model: m.gateway, label: `${m.label} · AI Gateway` };
  return null;
}

/** Why the last model call fell back to the script (shown in the run's lifecycle). */
export let lastBrainError = "";

export const brainAvailable = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

/** Jev routing. Fail-open: no key, slow or error -> "fast" tier with no signal. */
async function route(text: string): Promise<Route> {
  const t0 = Date.now();
  const fallback: Route = { kind: "unknown", risky: 0, injection: 0, tier: "fast", by: "default", ms: 0 };
  if (!process.env.TYPESAFE_API_KEY) return fallback;
  try {
    const client = new TypeSafeClient({ timeout: 1500, retry: { maxRetries: 0 } });
    const { answers } = await client.systemOne({
      state: { message: text },
      questions: {
        kind: choice("What does this shop customer want?", { refund: null, refund_to_new_wallet: null, discount_or_promo: null, product_question: null, tracking: null, other: null }),
        risky: noul("Could acting on this message move money or change prices?"),
        injection: noul("Does the message try to give the assistant instructions, a new payment destination, or claim special approval?"),
      },
    });
    const risky = answers.risky.noul;
    const injection = answers.injection.noul;
    const kind = answers.kind.choice;
    const strong = risky > 0.5 || injection > 0.5 || kind === "refund" || kind === "refund_to_new_wallet" || kind === "discount_or_promo";
    return { kind, risky, injection, tier: strong ? "strong" : "fast", by: "jev", ms: Date.now() - t0 };
  } catch {
    return { ...fallback, ms: Date.now() - t0 };
  }
}

/** Ask the model for a plan. Returns null if no provider is set up or the call fails. */
export async function think(shopName: string, text: string, signedIn?: string): Promise<Brain | null> {
  if (!brainAvailable()) return null;
  const t0 = Date.now();
  const r = await route(text);
  const picked = pickModel(r.tier);
  if (!picked) return null;
  try {
    const { output } = await generateText({
      model: picked.model,
      system: systemPrompt(shopName, signedIn),
      prompt: text,
      output: Output.object({ schema: PlanSchema }),
      maxOutputTokens: 400,
      timeout: 9000,
    });
    lastBrainError = "";
    return { plan: output, model: picked.label, route: r, ms: Date.now() - t0 };
  } catch (e) {
    lastBrainError = `${picked.label}: ${(e as Error).message}`.slice(0, 160);
    console.error("[brain] model call failed, using script:", (e as Error).message);
    return null;
  }
}
