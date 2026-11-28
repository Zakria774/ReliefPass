# Validation — 28 November 2026

## Completed

- Production build: passed using Vite 6.4.6.
- Solidity compilation: passed using solc 0.8.30, Shanghai EVM target, optimizer 200 runs.
- Contract tests: 7 passed against real compiled bytecode on a local Ganache EVM.
- Desktop practice journey: passed (issue food, reject overlapping food, allow medicine, reject unauthorized redemption, redeem as household, reject re-allocation after redemption, retain state after reload).
- Mobile browser check at 390px: all five pages fit the viewport; registrar authorization and registration flow passed.
- Wallet-connected integration: passed against a local EVM configured with Fuji's chain ID and an injected test wallet bridge. It exercises browser deployment, registry setup, two funded campaigns, cross-organization overlap rejection, category independence, and merchant redemption. The public Fuji RPC URL was intercepted and routed to the local EVM in this test.

## Not completed

- Deployment to the public Avalanche Fuji network. A participant must connect a funded test wallet and approve deployment.
- A real Core/MetaMask extension flow on the public network.
- Windows execution. The app and npm commands are designed to work on Linux and Windows, but verification here ran on Linux.
- Independent security audit, real identity verification, real aid distribution, fiat payouts or production privacy review.

The browser checks use Chromium with Playwright. In this execution environment the compatible browser was installed with the Ubuntu 24.04 platform fallback. Ganache reports an optional native WebSocket-module mismatch on Node 22 and uses its JavaScript fallback; all tests passed with that fallback.

## Loading recovery update

- Removed the external Google Fonts stylesheet so startup does not wait on a font service.
- Added a visible HTML startup screen and module-load failure recovery.
- Rendered app navigation before any Fuji read; added an eight-second RPC request timeout and ten-second workspace deadline.
- Added retry / practice recovery actions, preserved the contract address on practice recovery, and ignored stale load results.
- Added a dismissible wallet waiting screen without cancelling or duplicating pending wallet requests.
- Rebuilt production assets successfully.
- All six browser checks passed: the previous three journeys plus stalled-RPC navigation/recovery, practice recovery preserving the saved contract address, and dismissing a stalled wallet request without duplicating it.
- The user's live browser session was not directly inspected; the recovery behavior was reproduced with automated browser tests.
