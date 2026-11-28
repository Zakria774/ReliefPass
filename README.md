# ReliefPass

**Coordinated aid. Visible impact.**

ReliefPass is a BASECAMP hackathon prototype for coordinating category-specific aid across participating organizations. A registered household can receive one allocation per category per shared aid round, regardless of which organization issues it. The household authorizes redemption to an approved merchant, and the smart contract pays the merchant atomically.

Track: **Payments & Fintech**, with Open Innovation as an optional secondary track.

## Deployed prototype

ReliefPass was deployed to **Avalanche Fuji C-Chain (43113)** during the team's walkthrough.
Contract: `0x613644C997AD18325de9549e13038B733daf6632`
Explorer: https://explorer-test.avax.network/c-chain/address/0x613644C997AD18325de9549e13038B733daf6632

The walkthrough confirmed funded campaigns, food issuance, cross-organization overlap rejection, separate medicine issuance, household-authorized redemption, a 0.01 test AVAX merchant payment, and continued allocation blocking after redemption. Expiry/reclaim passed local contract tests; a public Fuji reclaim walkthrough has not been confirmed.

The front page explains the project and offers two paths: **View Fuji workspace** attaches this contract when no other address is saved; **Try the practice demo** uses fictional local accounts. Existing saved contract selections are preserved. A wallet is required for authorized writes, not for viewing the introduction. Public website hosting remains pending and is separate from the contract deployment.

## Start on Linux or Windows

Use Node.js 22 LTS or newer and npm. In a terminal inside this folder:

```bash
npm install
npm run dev
```

Open the localhost URL printed in the terminal, normally http://localhost:5173.

The website opens with a project introduction. **Practice mode** is available from that page. Its fictional balances and payments are simulated in browser storage; they are not blockchain transactions. The role selector changes fictional wallets only in this mode.

If Linux reports EROFS for the npm cache, use a writable cache:

```bash
npm install --cache /tmp/reliefpass-npm
```

## Rehearse the story

1. Open **Vouchers & coverage**, with **Organization A** selected.
2. Issue a food voucher for Household 01, worth 0.01 test AVAX.
3. Switch the practice wallet to **Organization B**. Try issuing food for the same household and round: the allocation is rejected.
4. Change the category to **Medicine** and issue it successfully.
5. Switch to **Household**, open the food voucher, choose Community Essentials and authorize redemption.
6. Return to Overview. The paid total increased and reserved funds decreased. The voucher is marked redeemed and has no redeem button.
7. Switch to Organization B and try issuing food again: the allocation is still blocked after redemption.

The contract tests also attempt repeat redemption directly and confirm rejection. For a short expiry demo, issue a separate category with a one-minute expiry, wait until expiry, refresh, open it and reclaim. Funds return to the issuing campaign. An expired voucher occupies its allocation until reclaimed.

## Deploy to Avalanche Fuji

A real Fuji deployment is **required for the hackathon**. An existing deployment is listed above. You do not need to redeploy to use it. The steps below are for a separate fresh deployment; no wallet keys are included.

1. Install Core or MetaMask in your browser. Use a dedicated test wallet and get Fuji test AVAX:
   https://build.avax.network/console/primary-network/faucet
2. In **Network setup**, select **Avalanche Fuji**, then **Connect wallet**.
3. Select **Deploy ReliefPass** and approve the wallet transaction. This compiles the Solidity contract before the dev server starts; the app uses its ABI and bytecode. The deploying account becomes registrar.
4. The contract address is saved in this browser. Copy it from Network setup and share it with your teammate. Your teammate selects Fuji and attaches that same address. Each browser otherwise has separate practice data.
5. As registrar, use **Registry** to approve two organization wallet addresses, a merchant (choose accepted categories), and a fictional household wallet. Registration automatically generates a random bytes32 household ID.
6. Create an aid round. Set the start a few minutes in the past and end tomorrow. Rounds cannot overlap and apply across all campaigns.
7. Switch your extension to organization A, reconnect, and create a funded campaign. Repeat with organization B. Fund organization and household wallets with enough test AVAX for gas.
8. Issue and redeem as in the practice story, switching real wallet accounts for each role and reconnecting each time.
9. Open the contract or transaction explorer links to demonstrate actual Fuji activity. Share the contract address and successful deployment transaction with your submission.

If browser deployment is inconvenient, open `contracts/ReliefPass.sol` in https://remix.ethereum.org, select compiler **0.8.30**, EVM target **Shanghai**, optimization **200 runs**, and deploy using a browser wallet on Fuji. Attach the resulting address in Network setup. The source is self-contained with no Solidity imports.

Fuji chain ID is **43113**; RPC is `https://api.avax-test.network/ext/bc/C/rpc`; explorer is `https://explorer-test.avax.network/c-chain`.

Never put a private key, seed phrase or wallet password in source code, chat, screenshots, or GitHub.

## Test and build

```bash
npm test
npm run build
npm run preview
```

`npm test` compiles and exercises the actual Solidity bytecode on a local Ganache EVM. Tests cover cross-organization overlaps, category independence, authorization, merchant payment, replay prevention, canonical rounds, expiry/reclaim, campaign balances, failed-payment rollback, and reentrancy resistance.

Browser checks are available separately:

```bash
npx playwright install chromium
npm run test:ui
```

On Linux you may need the browser dependencies installed by your system administrator. On unsupported Linux releases you can point `RELIEFPASS_CHROMIUM` at a compatible Chromium executable, or use Playwright's documented platform support. Contract tests do not require a browser.

The production build is in `dist`. Serve it through HTTP/HTTPS; do not open `index.html` directly from the filesystem. A public HTTPS static host can serve the frontend. No backend or database is needed for this prototype.

## Work together

- Linux teammate: own `contracts/`, `scripts/`, contract tests and Fuji deployment.
- Windows teammate: own `src/main.js`, `src/style.css`, and presentation flow.
- Coordinate changes to `src/store.js`, which bridges the UI and contract. Recompile after any Solidity change and share `src/contract.json` or rebuild it.
- Share the same deployment address. Never independently deploy two contracts and expect their aid allocations to coordinate.
- `docs/CONTRACT_API.md` describes shared methods and types.

## What the contract enforces

- Only the registrar enrolls organizations, merchants, households and canonical non-overlapping aid rounds.
- One wallet and one opaque ID per enrolled household. Enrolled household wallets cannot be rotated in this prototype.
- Only an approved organization can create a campaign and issue vouchers from its own campaign.
- Issuance reserves fully funded value. The overlap key is `(household ID, round ID, category)` across all campaigns.
- Categories are Food (0), Medicine (1), Shelter (2). Merchants have a bit mask: Food=1, Medicine=2, Shelter=4; 7 accepts all.
- Only the household wallet redeems. Recipient must be an approved merchant for that category.
- Payment and voucher state change are atomic. If payment fails, nothing is marked spent. A reentrancy guard protects payment paths.
- Redeemed allocations stay occupied for the entire round. Unspent, expired vouchers can be reclaimed by anyone to return funds to the originating campaign and clear that allocation.
- The campaign owner can withdraw only unallocated funds. There is no donor refund entitlement; donors trust the organization with those funds.

## Boundaries and honest claims

This is a testnet prototype, not a production aid system. Native test AVAX represents demo aid value; it is not pegged to PKR and is not fiat settlement. Vouchers are fully redeemed in one payment, with no partial spending.

The registrar is trusted to verify households offline and to avoid registering one real household under multiple IDs or wallets. A random ID is not proof of identity. The app has no CNIC integration or government verification. Pseudonymous IDs, wallets, categories and amounts are public; beneficiaries can be linked through activity. Do not enter real personal data. Even a hash of a predictable identifier can leak information.

A payment proves authorization and settlement, not delivery of goods. Merchant/household collusion, stolen keys, appeals, exceptions for legitimate top-ups, offline access, gas sponsorship, and key recovery are out of scope. Organizations and registrars must agree on category definitions and round boundaries. Organizations cannot make overlapping rounds; a malicious registrar still controls enrollment and approvals. Freezing an organization stops new issuance but does not cancel its already issued vouchers.

The frontend reads up to 100 entries per collection and lists local browser receipts only. State and balances come from the contract in Fuji mode; the receipts panel is not a complete historical index. A production system needs an event indexer and pagination. Reclaiming an expired voucher clears the allocation; without reclaim it remains blocked intentionally. Unallocated funds have no automatic redistribution or expiry.

The contract has no external audit. Use test AVAX only. The browser source includes deployment bytecode intentionally; it contains no secret. The app never requests a private key. Wallet approvals still need review.

## Inspiration and attribution

The prototype's application code is a new implementation for this project. It draws conceptual inspiration from:

- Trustify: https://github.com/plc50/Trustify (humanitarian custody and proof-based settlement).
- Proffer's 2017 hackathon write-up: https://medium.com/proffernetwork/proffer-hackathon-winners-2017-1adb2078a691 (shared funding rules and off-chain personal data).
- WFP Building Blocks: https://www.wfp.org/building-blocks (coordination across aid organizations).

No code from these projects is included. Dependencies have their own licenses. Lucide icons are ISC licensed. This prototype uses AI-assisted implementation; team members should review, understand and accurately describe their own work. Confirm the event's policy on tools and pre-existing code.

Project code is released under the MIT license in `LICENSE`.

## If the page appears stuck

The app renders its navigation before reading Fuji and stops waiting for workspace data after ten seconds. Network errors offer **Try again** and **Open practice mode**. If a wallet prompt is pending, **Keep browsing** dismisses the waiting screen without cancelling the request or submitting another one. Check your wallet to finish or reject that request.

You can also open http://127.0.0.1:5173/?practice=1#setup to start in practice mode. This changes only the workspace mode; the saved contract address and practice data remain intact. The interface uses system fonts and needs no Google Fonts connection. If JavaScript cannot load, a startup message provides recovery instructions.
