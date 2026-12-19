import type { SponsorPoolData } from './stellar/balance';

/** The pool a sponsor holds right after a confirmed first deposit. */
export function poolAfterDeposit({
  sponsor,
  campaignId,
  ratioBps,
  amount,
}: {
  sponsor: string;
  campaignId: string;
  ratioBps: number;
  amount: bigint;
}): SponsorPoolData {
  return {
    sponsor,
    campaignId,
    ratioBps,
    cap: amount,
    deposited: amount,
    remaining: amount,
    matched: 0n,
  };
}

export type SponsorPoolRefresh =
  | { status: 'fresh'; pool: SponsorPoolData | null }
  | { status: 'stale'; pool: SponsorPoolData | null };

/**
 * Re-reads the pool. When the read fails the last known pool is kept and the
 * result is marked stale, so an RPC error never looks like a lost deposit.
 */
export async function refreshSponsorPool(
  read: () => Promise<SponsorPoolData | null>,
  lastKnown: SponsorPoolData | null,
): Promise<SponsorPoolRefresh> {
  try {
    return { status: 'fresh', pool: await read() };
  } catch {
    return { status: 'stale', pool: lastKnown };
  }
}
