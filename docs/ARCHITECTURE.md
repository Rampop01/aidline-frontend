# Architecture

How the app reads data, writes to the chain, waits for the indexer and reports failures.

## Overview

```
Browser (Next.js App Router)
  │
  ├─ reads ──► Aidline API (indexer)          src/lib/api.ts
  │            or read-only contract calls
  │
  ├─ writes ─► Stellar wallet signature       src/lib/useTx.ts
  │            └─► contract call (Soroban)    src/lib/stellar/tx.ts
  │
  └─ after confirm ──► wait for indexer ──► router.refresh()
```

## Reads

Server components fetch campaign, donor, verifier and stats data through the `api` client in [`src/lib/api.ts`](../src/lib/api.ts).

- Requests go to `config.apiUrl` and are cached with Next.js `revalidate: 30`.
- GET reads abort after `READ_TIMEOUT_MS` (8s) so a slow API cannot hold a page open; the page shows its unavailable state instead.
- Amounts stay as stroop strings or `bigint` end to end. They never become JavaScript numbers.
- Some read-only contract views are used where the API is not the source of truth; those follow the same typed wrappers pattern as writes.

Errors from the API are thrown as `ApiError` with an HTTP `status`, a message, and optional field `issues` for forms.

## Writes

Every state change is a contract call built in [`src/lib/stellar/tx.ts`](../src/lib/stellar/tx.ts):

1. **Prepare** — build the transaction against the account and simulate it (`prepareTransaction`) so the footprint and fee are correct.
2. **Sign** — hand the envelope to the user's wallet (Stellar Wallets Kit). The app never holds keys.
3. **Submit** — `sendTransaction` to the configured Soroban RPC.
4. **Confirm** — poll until the transaction leaves `NOT_FOUND`. Network blips are retried; a submitted transaction is not reported as failed because one poll dropped.

Typed wrappers (`aidline.donate`, `aidline.createCampaign`, …) encode each entry point. Pledges may also `approve` the token contract before `create_pledge`.

[`src/lib/useTx.ts`](../src/lib/useTx.ts) drives the UI through those phases (`preparing` → `prepared` → `signing` → `submitting` → `confirming` → `syncing`) so users always know what is happening.

## Indexer wait

The contract is the source of truth, but pages render from the indexer. After a transaction confirms, `useTx` polls the optional `synced()` callback (up to ~18s) before `router.refresh()`. That way the page the user sees already includes their gift, release or refund.

## Error handling

| Layer            | Behaviour                                                               |
| ---------------- | ----------------------------------------------------------------------- |
| API reads        | `ApiError`; pages fall back to empty or unavailable states              |
| Build / sign     | Message via `describeError`, attributed to the step that failed         |
| Submit / confirm | Network rejection or timeout message; hash shown when one exists        |
| Contract         | Numeric error codes mapped through optional `contractErrors` in `useTx` |
| Render           | Route `error.tsx` screens with Try again and a useful next link         |

Funds are never at risk from a frontend failure: a failed signature is not submitted, and a confirmed transaction is final on chain regardless of what the UI shows.
