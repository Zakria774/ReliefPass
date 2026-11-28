# Contract and frontend interface

All array IDs are zero-based uint256. Amounts are integer wei; the UI converts test AVAX using ethers `parseEther` and `formatEther`. Times are Unix seconds. Household IDs are random bytes32 values generated with cryptographic randomness, never real identifiers or hashes of CNIC numbers.

| Function | Caller | Effect |
|---|---|---|
| `setOrganization(wallet, name, active)` | Registrar | Enroll or update organization |
| `setMerchant(wallet, name, categories)` | Registrar | Enroll or update merchant category mask |
| `registerHousehold(id, wallet)` | Registrar | Enroll unique ID and wallet |
| `createRound(name, start, end)` | Registrar | Append canonical period, with no overlap |
| `createCampaign(name)` payable | Approved organization | Create campaign, optionally fund |
| `fundCampaign(id)` payable | Anyone | Add unallocated funds |
| `issueVoucher(campaignId, householdId, roundId, category, amount, expiresAt)` | Campaign organization | Reserve funds, lock shared allocation slot |
| `redeemVoucher(id, merchant)` | Registered household wallet | Spend voucher and pay eligible merchant |
| `reclaimExpired(id)` | Anyone | Return expired unspent value to campaign, clear slot |
| `withdrawAvailable(id, amount)` | Campaign owner | Withdraw unallocated funds only |
| `allocationKey(householdId, roundId, category)` | Read | Compute shared overlap key |
| `allocation(key)` | Read | Voucher ID + 1; zero means available |
| `counts()` | Read | Organization, merchant, household, round, campaign, voucher counts |

Public array getters: `organizations(id)`, `merchants(id)`, `households(id)`, `rounds(id)`, `campaigns(id)`, `vouchers(id)`. The generated `src/contract.json` contains the full ABI and deployment bytecode. `src/store.js` maps these getters to JavaScript objects.

Voucher statuses: 0 active, 1 redeemed, 2 reclaimed. Status 0 plus `expiresAt <= block.timestamp` means expired, awaiting reclaim.

Shared allocation keys do not contain campaign IDs or organization addresses. This is essential: different organizations must see and enforce the same household entitlement.

For all campaigns, `contract balance >= sum(available + reserved)`. Payments increase `paid`, reduce `reserved`, and reduce contract balance. Reclaim moves reserved to available without moving funds. Donation increases available. Withdrawal reduces only available. Forced transfers can make the balance larger, so equality is not assumed in all circumstances.
