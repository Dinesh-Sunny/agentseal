# NOTES - API surprises and decisions (one line each, newest first)

- 2026-12-12 React 19 / Chromium: `scrollIntoView({behavior:"smooth"})` can return a Promise - never return it from a useEffect arrow (React treats it as a bad cleanup and the page breaks).
- 2026-12-12 eslint-config-next 16 flags setState directly in an effect (react-hooks/set-state-in-effect): set state in a promise callback or remount with `key`.
- 2026-12-12 Next 16.5 with Cache Components: a GET route handler that reads no request data is prerendered at build. All demo API calls are POST.
- 2026-12-12 Solana Confidential Compute (kit README, 1 Dec): sidecar signs only verifier txs, AMD/Nitro paths fail closed, shared devnet signer records expired. Mock signer until confirmed with Tino.
