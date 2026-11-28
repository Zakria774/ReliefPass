# Validation — 28 November 2026

## Completed

- Production build: passed using Vite 6.4.6.
- Solidity compilation: passed using solc 0.8.30, Shanghai EVM target, optimizer 200 runs.
- Contract tests: 7 passed against real compiled bytecode on a local Ganache EVM.
- Desktop practice journey: passed (issue food, reject overlapping food, allow medicine, reject unauthorized redemption, redeem as household, reject re-allocation after redemption, retain state after reload).
- Mobile browser check at 390px: all five pages fit the viewport; registrar authorization and registration flow passed.
- Wallet-connected integration: passed against a local EVM configured with Fuji's chain ID and an injected test wallet bridge. It exercises browser deployment, registry setup, two funded campaigns, cross-organization overlap rejection, category independence, and merchant redemption. The public Fuji RPC URL was intercepted and routed to the local EVM in this test.

## Remaining verification limits

- Public Fuji deployment and the main voucher/payment walkthrough were subsequently completed by the team. Contract: `0x613644C997AD18325de9549e13038B733daf6632`. This is based on the team’s screenshots and confirmations; the test runner uses a local EVM.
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

## Introduction UI update — 29 November 2026

Added a responsive project introduction, participant/workflow explanation, illustrative aid example, blockchain purpose, prototype limitations, practice entry and existing Fuji-workspace entry. The known deployment is attached on Fuji entry only if no other contract address is saved. No Solidity changes or redeployment are required.

Production build and all 7 contract tests passed with the current dependencies. Added desktop/mobile introduction browser checks and adjusted existing tests to enter the dashboard explicitly. Browser checks could not run in this session: the Playwright browser executable was absent and the system Chromium could not launch in the execution sandbox. These new visual checks remain unverified; earlier browser-check results describe the previous UI.

Public website hosting remains paused. Source changes are local and have not been pushed to GitHub.

## Submission website review — 29 November 2026

The browser was restored successfully after the earlier environment limitation. All **8 browser checks passed**, including the introduction, practice entry, mobile viewport fit after the introduction is visible, existing-contract selection, the aid workflow, registry roles, local-EVM wallet integration, stalled-RPC recovery and pending-wallet recovery. The desktop introduction screenshot was visually inspected. Mobile screenshot capture failed in this runtime; mobile DOM layout and navigation checks passed. This supersedes the earlier statement that the introduction browser checks were unverified.

The final production build passed. Seven contract tests passed during finalization with the current dependencies; no Solidity changes were made in this UI review. Added docs/SUBMISSION.md to distinguish confirmed walkthrough results, simulated examples, remaining evidence links and hosting status. Source ZIP contains new files that are not yet in GitHub. Public hosting and GitHub publication were not performed.
