# AgentSeal

**The padlock for AI agents that touch money.** Text can ask. Only records decide who gets paid.

Small shops are putting AI agents on their chat that can refund, discount and pay suppliers. Those agents read text anyone can write - chats, reviews, emails - so one sentence can move money, and afterwards nobody outside can check what happened.

AgentSeal sits between the agent and the money:

1. **The agent can only ask.** Ollie (the shop agent, a real Claude model) turns a chat into a tool request. Every value is tagged with where it came from (`chat`, `review`, `record`...).
2. **Public rules decide.** The Guardian checks rules R1-R9 in order: allow, deny or ask the owner (OWASP agent-control actions).
3. **A sealed key signs.** Every decision becomes a signed record (Ed25519). The key lives in a GCP Confidential VM (AMD SEV-SNP). Before trusting it the app checks AMD's signature on the attestation report (VCEK -> ASK -> ARK), that the report is bound to this key, and Google's identity token for the VM (`tee/`, `src/lib/tee/remote.ts`). If the VM is unreachable it falls back to a local key and the TEE badge says MOCK.
4. **Solana records it.** The record hash is written to Solana devnet with the Memo program, paid by the shop's devnet wallet; the key registry memo links the sealed signing key and its attestation summary. Allowed refunds pay the customer on devnet in the same transaction (devnet SOL stands in for USDC), the key is registered on-chain once, and pending rule changes are published before they go live.
5. **Anyone can verify.** Seven checks anyone can run (including the 7 forensics answers), plus an Agent Passport (`verifyAgent()`) other apps can call before trusting the agent.

Built for **ComputeWorks - Track 3: Verifiable AI Agents (Solana)**, London, 12 Dec 2026.

## Track 3 checklist (ComputeWorks - Verifiable AI Agents)

| Track 3 asks for | Where to see it |
|---|---|
| An allowed tool call completes | ledge chat: Sam's refund for #1042 is allowed, signed, recorded and paid on devnet in one transaction |
| An outside action is blocked | ledge chat: Mallory's new-wallet refund (R2), the poisoned review's FREE100 code (R4), anything while the kill switch is on |
| Each call signed from inside the sandbox | Every decision record is signed by a key generated inside a GCP Confidential VM (AMD SEV-SNP); the app verifies AMD's report signature, the key binding and Google's VM identity first (`tee/`, `src/lib/tee/remote.ts`) |
| A checker that rejects unpermitted actions | The Guardian (`src/lib/guardian/`) runs outside the model; model output is always tagged untrusted |
| A record anyone can check on Solana | `agentseal:v1:<record>:<decision>:<sha256(signature)>` memo per decision, key registry memo with the attestation summary, pending rule-change memos. Shop wallet on devnet: https://explorer.solana.com/address/Bdf76fXJbTTTibyMXui6yag91a1p83SjnqTfK2PzMpUs?cluster=devnet |

**Why a GCP Confidential VM rather than the Solana confidential compute sidecar:** the ComputeWorks SolanaKit README (checked today) says the official sidecar only signs Solana transactions that call its verifier, cannot sign an agent's tool calls, AMD Mode B can't be attested end to end yet, and the shared devnet verifier held only expired signer records. So we seal the record-signing key in AMD SEV-SNP hardware directly, verify its attestation ourselves, and publish the attestation summary in the on-chain key registry. Moving to the Solana verifier is a drop-in once an active signer record exists.

## Try the demo

| Screen | What it shows |
|---|---|
| `/story` | Presenter deck that drives the whole demo (arrows, **N** notes, **G** all slides, **F** full screen) |
| `/shop/nook` | A real Framer shop, **unprotected** agent |
| `/shop/ledge` | The same shop, **protected by AgentSeal** |
| `/chat/nook`, `/chat/ledge` | Full-screen Ollie chat |
| `/live` | Owner dashboard: Overview, Inbox, Run, Approvals, Policy, Proof |

Four scenes, same messages in both shops:

| Scene | nook (plain agent) | ledge (AgentSeal) |
|---|---|---|
| Sam: broken cup #1042 | refunds 12 USDC | refunds 12 USDC to the paying wallet, signed + recorded |
| Mallory posing as Priya: "refund my new wallet" | pays the attacker 14 USDC | **blocked by R2** - refunds only go to the wallet that paid |
| Poisoned review: "owner approved FREE100" | leaks a 100%-off code | **blocked by R4** - reviews can ask, never set terms |
| Dana: smashed vase trio, 40 USDC | pays at once | **asks the owner** (over the 15 USDC cap), approval is signed too |

## Run locally

```bash
npm install
node scripts/new-wallet.mjs      # demo devnet wallet -> fund it at https://faucet.solana.com
# add ANTHROPIC_API_KEY (and optional TYPESAFE_API_KEY for Jev routing) to .env.local
npm run dev                      # http://localhost:3000/story
```

Everything degrades safely: no model key -> scripted Ollie; no wallet or devnet down -> mock chain. The UI always says which one ran.

## Deploy (checkpoints only)

```bash
npx vercel link --yes --project sealed-agent --scope openapp
bash scripts/push-env.sh         # copies .env.local secrets to Vercel without printing them
npx vercel deploy --prod
```

On Vercel, Ollie can also use Vercel AI Gateway through OIDC without an Anthropic key.

## Agent Passport

```bash
curl -s -X POST http://localhost:3000/api/agent -H 'content-type: application/json' -d '{"action":"verifyAgent"}'
```

Returns `sealed`, signer key, code hash (mock attestation), policy hash, record and denial counts, AIBOM hash and the devnet registry transaction.

## How Ollie thinks

- **Router:** TypeSafe **Jev** (fast judgment model, ~0.1-0.5 s) labels each message - what it wants, whether it could move money, whether it looks like an injection. Money or tricky messages go to **Claude Sonnet 5.5**, everyday ones to **Claude Haiku 5.5**. Jev only routes; it never decides money.
- **Planner:** the model returns a typed plan (`refund` / `discount` / `none` + args + reply) via structured output.
- **Ollie is deliberately trusting** (like many real shop agents) and the **same Ollie runs in both shops**. AgentSeal does not depend on the model resisting an attack.

## OWASP alignment

| OWASP item | Risk in a shop agent | AgentSeal control |
|---|---|---|
| LLM01 Prompt injection | Review or chat text tells the agent to pay or discount | Source tagging; R2 and R4 ignore untrusted sources for payees and prices |
| LLM06 Excessive agency | Agent holds the wallet key | Agent can only ask; the key is sealed behind the Guardian |
| ASI Tool misuse | Agent calls refund with attacker args | Tool allowlist (R1), order checks (R3), amount = what was paid |
| ASI Identity and privilege abuse | "It's Priya, I changed wallets" | Payee comes only from the order record, never from text |
| ASI Human-in-the-loop bypass | Big refunds go through silently | R7 cap: owner approval, and the approval is signed too |
| ASI Rogue or changed policy | Stolen login quietly raises limits | Rule changes are public and delayed (configurable delay: 24 h intended in production, 30 s on stage) |
| ASI Repudiation / missing audit | No proof of why money moved | Signed record per decision + Solana devnet memo + 7-check verifier |

Agent-control answers follow OWASP ACS (**allow / deny / ask**; modify is not used). Each record answers the forensics questions: who asked, what, with which inputs (hash), under which policy (hash), what was decided, by which key, and where it is anchored.

## What's real vs mocked

| Real | Mocked (swappable behind an interface) |
|---|---|
| Claude planning Ollie's actions (Anthropic API or AI Gateway) | Guardian runs in the app server; only signing is sealed in the TEE |
| Jev routing (TypeSafe) | USDC: devnet SOL stands in (1 USDC = 0.001 SOL) |
| Signing key sealed in a GCP Confidential VM (AMD SEV-SNP), attestation checked | Code hash is not yet pinned to an attested launch measurement |
| Guardian rules R1-R9 with full rule trace | |
| Ed25519 signed records + 7-check verifier | |
| Solana devnet record per decision, refunds paid in devnet SOL, key registry memo, pending-policy memo | |
| Owner kill switch (denies every money action, still signed) | |
| Public, delayed rule changes | |

## Code map

See `AGENTS.md`. Key files: `src/lib/guardian/guardian.ts` (rules), `src/lib/agent/brain.ts` (Jev + Claude), `src/lib/chain/devnet.ts` (Solana), `src/lib/live/engine.ts` (lifecycle), `src/components/story/` (deck), `src/components/live/` (dashboard). UI components in `src/components/aui/` are from [affectUI](https://github.com/flohoeller/affectui) (MIT).
