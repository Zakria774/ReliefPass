# ReliefPass: 90-second pitch and demo

## Problem

When organizations distribute aid independently, they can unintentionally fund the same need while other needs remain unmet. They need coordination that does not depend on one organization's private spreadsheet.

## Our proposal

A shared aid round on Avalanche. A registered household gets one allocation per category per period across participating organizations. Food does not block medicine or shelter. The household authorizes redemption and the contract pays an approved merchant.

## Demo

1. Show two funded campaigns and one registered fictional household.
2. Organization A issues food.
3. Organization B attempts food in the same period: blocked by the shared contract rule.
4. Organization B issues medicine: allowed.
5. Household authorizes food redemption to a merchant.
6. Show the confirmed payment, voucher state, campaign balances and Fuji explorer.
7. Explain that a second redemption fails and the food allocation remains occupied after redemption.

## Why Avalanche and a contract?

Organizations share the same rules and settlement state. The contract reserves funds, prevents repeat spending, and pays the selected approved merchant. No organization's browser can override the contract's checks.

## What we do not claim

We do not prove identity or physical delivery. Enrollment is trusted and uses fictional households. Native test AVAX represents value for the demo. Public voucher metadata has privacy tradeoffs. Coordination works only among participants using this contract and agreed periods. Legitimate extra aid requires a future exception/appeal process. This is not a globally novel category or an audited production product.

## Next step

Validate the allocation policy with aid workers, add a private eligibility credential mechanism and appeals, then explore stable-value settlement and beneficiary gas sponsorship. These are future work, not implemented features.
