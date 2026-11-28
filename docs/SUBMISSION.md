# ReliefPass — submission notes

## Project statement

ReliefPass is a shared aid-coordination and voucher-payment prototype. Participating relief organizations fund campaigns and issue category-specific vouchers to registered households. An Avalanche smart contract blocks overlapping allocations for the same household, category and aid round, while allowing support for separate needs. The household authorizes redemption at an approved merchant, and the contract settles payment and marks the voucher spent atomically.

## Network and code

- Track: Payments & Fintech; Open Innovation is an optional secondary fit.
- Repository: https://github.com/Zakria774/ReliefPass
- Network: Avalanche Fuji C-Chain, chain ID 43113.
- Contract: `0x613644C997AD18325de9549e13038B733daf6632`
- Explorer: https://explorer-test.avax.network/c-chain/address/0x613644C997AD18325de9549e13038B733daf6632
- Website hosting: not published by this task; local build only.
- Front page: open the server's root URL, or `/#home`.

## Demonstrated by the team on Fuji

Two organizations and funded campaigns; food issuance; cross-organization duplicate rejection; separate medicine issuance; household-authorized redemption; 0.01 test AVAX received by the merchant; food allocation remains blocked after redemption. These results were confirmed by the team during the deployment walkthrough. The front page labels its example as illustrative rather than showing static figures as live data.

## Rehearse before judging

1. Show the front page and explain the problem and participant roles.
2. Open practice mode for a repeatable fictional workflow, clearly identifying it as a simulation.
3. Issue food from Organization A; attempt food from Organization B for the same household and period; then issue medicine from B.
4. Switch the practice wallet to Household and redeem the food voucher.
5. Open Fuji mode to show actual contract records and the explorer. Existing expired vouchers cannot be redeemed again; redeemed records remain available as evidence.
6. For another real transaction, the registrar must create a valid non-overlapping aid round, organizations must issue unexpired vouchers, and signing accounts must have test AVAX for gas. Do not redeploy merely because a voucher expired.
7. Save actual deployment and merchant-payment transaction URLs from the explorer. Add team names and any event-specific required fields to the submission form. Do not invent transaction hashes or claim public hosting until it is published.

## Boundaries

Household and merchant verification are trusted offline tasks; duplicate wallet registration checks do not establish real-world identity uniqueness. Wallet links, categories and amounts are public. A payment does not prove goods were delivered. AVAX here is valueless testnet currency, not fiat settlement. There is no independent audit. AI assistance and inspiration are disclosed in README.md.
