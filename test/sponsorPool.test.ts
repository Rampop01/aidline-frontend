import { describe, expect, it, vi } from 'vitest';

import { poolAfterDeposit, refreshSponsorPool } from '@/lib/sponsorPool';
import type { SponsorPoolData } from '@/lib/stellar/balance';

const deposit = { sponsor: 'GSPONSOR', campaignId: '3', ratioBps: 5_000, amount: 1_000_000_000n };

describe('poolAfterDeposit', () => {
  it('holds the whole deposit as cap and remaining, with nothing matched yet', () => {
    expect(poolAfterDeposit(deposit)).toEqual({
      sponsor: 'GSPONSOR',
      campaignId: '3',
      ratioBps: 5_000,
      cap: 1_000_000_000n,
      deposited: 1_000_000_000n,
      remaining: 1_000_000_000n,
      matched: 0n,
    });
  });
});

describe('refreshSponsorPool', () => {
  it('returns the pool it read', async () => {
    const onChain: SponsorPoolData = { ...poolAfterDeposit(deposit), matched: 10n, remaining: 5n };
    await expect(refreshSponsorPool(async () => onChain, null)).resolves.toEqual({
      status: 'fresh',
      pool: onChain,
    });
  });

  it('keeps the deposited pool when the refresh after a deposit fails', async () => {
    const read = vi.fn(async (): Promise<SponsorPoolData | null> => {
      throw new Error('fetch failed');
    });
    const deposited = poolAfterDeposit(deposit);

    const refreshed = await refreshSponsorPool(read, deposited);

    expect(read).toHaveBeenCalledOnce();
    expect(refreshed).toEqual({ status: 'stale', pool: deposited });
  });

  it('tells a failed read apart from a pool that does not exist', async () => {
    await expect(refreshSponsorPool(async () => null, null)).resolves.toEqual({
      status: 'fresh',
      pool: null,
    });
  });
});
