# AgentSeal - agent guide

The seal that protects AI agents that touch money. Text can ask; only trusted records decide who gets paid; every decision is recorded on Solana.
Hackathon: ComputeWorks Track 3 (Verifiable AI Agents), 12 Dec 2026. Spec + rules: the "AgentSeal" Claude Doc (Idea / Architecture / Build / Rules tabs).

## Map (folders mirror the Architecture tab)
| Path | Part | Notes |
|---|---|---|
| `src/lib/types.ts` | shared shapes | ToolRequest, Decision, DecisionRecord, FeedItem, Check, PassportResult |
| `src/lib/fixtures.ts` | demo data | orders, wallets, the 6 demo moments (deterministic) |
| `src/lib/agent/ollie.ts` | agent (Ollie) | scripted; can only ASK (returns a ToolRequest) |
| `src/lib/guardian/` | Guardian | `guardian.ts` pure rules R1-R8, `policy.json` = the rulebook (data, not code) |
| `src/lib/tee/signer.ts` | swap point 1: Signer | MockSigner (real Ed25519, key in process), fallback only |
| `src/lib/tee/remote.ts` + `tee/` | live signer | key sealed in a GCP Confidential VM (AMD SEV-SNP); AMD + Google attestation checked |
| `src/lib/chain/chain.ts` + `devnet.ts` | swap point 2: Chain | MockChain for balances; `devnet.ts` writes memos + refund transfers to Solana devnet (Solana Kit, RPC failover) |
| `src/lib/passport/` | Agent Passport | `verifyAgent()` - what LabelHop checks |
| `src/lib/engine/` | orchestration | `state.ts` in-memory state, `records.ts` sign records, `run.ts` demo moments, `verify.ts` checker |
| `src/app/api/demo/route.ts` | API | ONE POST endpoint, zod-validated (see NOTES.md for why POST) |
| `src/components/` | UI | Demo (3 panels), Chat, Feed, Proof, Checks |
| `src/app/verify/` | public checker | `/verify?id=rec-001` |
| `src/app/shop/{nook,ledge}` | shops | published Framer Shelf sites in an iframe + "Chat with Ollie" |
| `src/components/chat/` | shop chat | full-screen Ollie chat; `script.ts` = keyword replies + `intentOf()` |
| `src/lib/live/engine.ts` | live engine | per-shop state; each chat message = Interaction with lifecycle Steps (nook plain, ledge Guardian+sign+record) |
| `src/app/api/agent/route.ts` | live API | POST send/summary/status/approve/reset |
| `src/app/live/*` | owner dashboard, 6 pages | Overview, Inbox (`?f=&rule=`), Run `/live/run/[id]`, Approvals, Policy, Proof (`?id=rec-x`). One poll in `LiveProvider` |
| `src/components/live/` | dashboard parts | our builds of affectUI Pro patterns read from their docs: TraceWaterfall, GuardrailFunnel, ApprovalCard, BlockedOnYou, AgentLedger, AutonomyDial, ThreatModel. Palette: nook #d9531e, ledge #1f8a63 (validated) |
| `src/app/story` + `src/components/story/` | presenter deck | 18 slides (attestation slide + 3 appendix diagrams); scenario slides hold the lines to paste + live results. Keys: arrows, G grid, N notes, F full screen. Scenario texts = `SUGGESTIONS` in chat/script.ts |
| `src/components/aui/` | vendored affectUI free (MIT) | unmodified copies, eslint-ignored. Do not edit - wrap instead |

## Run
Demo screens: `/story` (presenter deck, drives everything), `/shop/nook`, `/shop/ledge` (chat), `/live` (dashboard, open on a second screen). Front door at `/`; old 3-panel demo at `/classic`.
`npm run dev` -> http://localhost:3000. Toggle "Plain agent" / "With AgentSeal", click moments 1-6 in order.

## Rules (short form - full list in the Rules tab)
- YAGNI, KISS, vertical slices in demo order; rule of three before extracting helpers.
- No API from memory: read the installed version's README / .d.ts / `node_modules/next/dist/docs` first. Pin versions.
- Library APIs only (node:crypto, zod, Solana Kit, @solana/confidential-compute). Never re-implement crypto or encoding.
- Fail closed: any error or unknown case in the Guardian = deny.
- Untrusted by default: chat, review, email, agent text. Only order/invoice records are trusted.
- Only 3 abstractions: Signer, Chain, OrderSource. Everything else plain code.
- Results as `{ ok, value } | { ok: false, reason }`. Comments say why, not what. Files < ~200 lines.
- No secrets in git (`.env.local` only). Mocks are always labelled MOCK in the UI.
- No unit tests this hackathon: each moment is checked by running it (UI or curl) 3 times.
- Log API surprises as one line in `NOTES.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
