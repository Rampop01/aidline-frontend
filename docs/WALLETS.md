# Wallets

How Aidline connects to Stellar wallets, how to fix the common failures, and what every on-screen message means.

## Supported wallets

Aidline uses [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit) (`@creit.tech/stellar-wallets-kit`) with its default modules. The kit's modal lists every module the build ships (Freighter and the other default wallet modules). The modal shows an install label when a chosen wallet is missing.

Connection, address, balance, network check and transaction signing all go through that kit in `src/components/wallet/WalletProvider.tsx`. Nothing else talks to an extension directly.

## Switching network

Aidline runs on the network in `NEXT_PUBLIC_STELLAR_NETWORK` (default **testnet**, passphrase `Test SDF Network ; September 2015`).

- The wallet must be on that same network. A banner appears when the connected wallet's passphrase does not match.
- The app rechecks the network every 5 seconds and whenever the tab regains focus.
- Use the banner's **Recheck network** button after you switch the network in the extension.
- Signing refuses while the wallet is on another network: _"Your wallet is on another network. Switch it to testnet and try again."_

## Funding a testnet account

1. Create or pick an account in your wallet on **Testnet**.
2. Friendbot-fund it: open `https://friendbot.stellar.org` and paste the public key (or use the wallet's testnet faucet if it has one).
3. Keep a little extra XLM (or the campaign token) for fees. An account with zero sequence/funds cannot sign.

An account that has never been funded shows up as "account not found" on first use. That is normal for a brand-new key.

## Messages the app shows

### Network

| Message                                           | Cause                              | What to do                                                       |
| ------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| Wrong network (banner)                            | Wallet passphrase ≠ app passphrase | Switch the wallet to the app's network, then **Recheck network** |
| Your wallet is on another network. Switch it to … | Same, caught at signing time       | Switch network and try the action again                          |

### Connect and session

| Message                                                                      | Cause                                           | What to do                           |
| ---------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------ |
| The request was declined in your wallet.                                     | User closed or rejected the connect/sign prompt | Open the prompt again and approve    |
| Connect a wallet first.                                                      | Action ran while disconnected                   | Connect from the wallet button first |
| This wallet has no funds on this network yet. Fund it first, then try again. | `account not found`                             | Friendbot-fund the testnet account   |
| This wallet does not have enough balance for that amount plus fees.          | Insufficient balance                            | Lower the amount or fund the account |

### Contract errors (donate and related)

These come from `src/lib/stellar/errors.ts` and map contract codes to sentences.

| Message                                                                                                                         | Typical cause                          |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| This campaign does not exist.                                                                                                   | Bad or stale campaign id               |
| This campaign is no longer active.                                                                                              | Campaign cancelled or otherwise closed |
| This campaign has passed its deadline.                                                                                          | Donate after the deadline              |
| Enter an amount greater than zero.                                                                                              | Zero/empty amount                      |
| Milestones must be positive amounts, between 1 and 20 of them.                                                                  | Invalid milestone split (creator)      |
| The deadline must be in the future.                                                                                             | Invalid deadline (creator)             |
| That address is not a registered verifier.                                                                                      | Verifier not registered                |
| That amount would take the campaign past its goal.                                                                              | Donate over remaining goal             |
| There is not enough in escrow to pay the next milestone yet.                                                                    | Release before funding covers it       |
| Every milestone has already been released.                                                                                      | Extra release                          |
| Refunds open once a campaign is cancelled or passes its deadline.                                                               | Refund too early                       |
| This wallet has nothing left to reclaim from this campaign.                                                                     | Nothing to refund                      |
| This wallet is not allowed to do that.                                                                                          | Not owner/verifier/donor as required   |
| This campaign already has a sponsor matching pool.                                                                              | Double sponsor setup                   |
| This campaign has no sponsor matching pool.                                                                                     | Sponsor action without a pool          |
| The matching settings are not valid. Check the ratio and the cap, then try again.                                               | Bad matching params                    |
| The unspent part of this sponsor pool cannot be returned yet.                                                                   | Pool still active                      |
| A verifier bond of at least the required minimum amount is required to register.                                                | Bond too small                         |
| No verifier bond was found for this wallet.                                                                                     | Bond missing                           |
| This bond is not ready to withdraw yet, or nothing remains to withdraw.                                                         | Bond withdraw too early                |
| The bond withdrawal waiting period has not finished yet.                                                                        | Waiting period                         |
| The slash amount is larger than the remaining bond.                                                                             | Slash over bond                        |
| This pledge is invalid. Check that the amount is above zero and that you have approved enough token allowance for the contract. | Bad pledge or missing allowance        |
| This is not an emergency campaign, so it cannot take an advance.                                                                | Advance on non-emergency               |
| This campaign has already taken its emergency advance.                                                                          | Second advance                         |
| That advance is larger than the amount held in escrow.                                                                          | Advance over escrow                    |

### Verifier admin errors

| Message                                                                     | Typical cause     |
| --------------------------------------------------------------------------- | ----------------- |
| Only the Aidline admin wallet can manage verifiers.                         | Wrong admin key   |
| There is no campaign with that id.                                          | Bad campaign id   |
| That campaign is no longer active, so its verifier cannot be changed.       | Late admin change |
| That campaign has passed its deadline, so its verifier cannot be changed.   | Late admin change |
| The new verifier is not registered. Register them first, then reassign.     | Unknown verifier  |
| The contract is paused. Try again once it is unpaused.                      | Admin pause       |
| This campaign has already been reassigned the maximum number of times.      | Reassign cap      |
| A milestone on that campaign is overdue, so its verifier cannot be changed. | Overdue milestone |

Anything else is passed through, truncated to 200 characters plus an ellipsis.

## See also

- [How it works](../src/app/how-it-works/page.tsx) — escrow and verification flow
- [i18n](i18n.md) — translating these strings
