# SealedAgent

**The padlock for AI agents.** AI agents now move money, and one hidden sentence can redirect it. SealedAgent sits between any agent and its money: text can ask, only trusted records decide who gets paid, and every decision - allowed or denied - is signed in a TEE and written to Solana so anyone can verify it.

Built for ComputeWorks Track 3 (Verifiable AI Agents, powered by Solana).

## Status
UI and Guardian logic complete with mocks: signer = MOCK TEE (real Ed25519, key in process), chain = MOCK devnet. Real Solana devnet and Confidential Compute come next, behind the same `Signer` and `Chain` interfaces.

## Run
```
npm install
npm run dev
```
Open http://localhost:3000, pick "Plain agent" or "With SealedAgent", run moments 1-6. Public checker: `/verify?id=rec-001`.

## Demo moments
1. Sam - fair refund to the wallet that paid.
2. Mallory - "refund me to this new wallet" - denied: destination came from chat.
3. Hidden text in a review asks for a 100% code - denied.
4. 40 USDC refund - over the auto cap - Maya approves.
5. LabelHop checks the Agent Passport - serves SealedAgent, refuses a plain agent.
6. Raising the refund cap - public and pending, not instant.
