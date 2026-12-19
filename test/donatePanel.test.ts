import { afterEach, describe, expect, it, vi } from 'vitest';

import { config } from '@/lib/config';
import { XLM_SAFE_BALANCE_FLOOR } from '@/lib/donationReserve';
import {
  donateAmountError,
  isOwnPledge,
  needsPledgeAllowance,
  pledgeLookupValidation,
  pledgeStatusLabel,
  pledgeStorageKey,
  pledgeSubmitAction,
  readPledgeAllowance,
  readStoredPledgeIds,
  saveStoredPledgeId,
  transactionSuccessMessage,
} from '@/lib/donatePanel';
import type { Pledge } from '@/lib/stellar/balance';

const ONE = 10n ** BigInt(config.tokenDecimals);

const basePledge: Pledge = {
  pledgeId: '7',
  donor: 'GDONOR',
  campaignId: '1',
  pledgedAmount: 100n * ONE,
  pulledAmount: 25n * ONE,
  active: true,
};

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('donateAmountError', () => {
  const remaining = 500n * ONE;

  it('asks for a valid amount when the input is empty or malformed', () => {
    expect(donateAmountError({ amount: null, mode: 'donate', remaining, balance: null })).toBe(
      'Enter an amount like 25 or 12.5',
    );
  });

  it('rejects zero for both flows', () => {
    expect(donateAmountError({ amount: 0n, mode: 'donate', remaining, balance: null })).toBe(
      'Enter an amount greater than zero',
    );
    expect(donateAmountError({ amount: 0n, mode: 'pledge', remaining, balance: null })).toBe(
      'Enter an amount greater than zero',
    );
  });

  it('caps a gift at what the campaign still needs', () => {
    expect(
      donateAmountError({ amount: 600n * ONE, mode: 'donate', remaining, balance: null }),
    ).toBe(`Only ${remaining / ONE} ${config.tokenSymbol} is still needed`);
  });

  it('rejects a gift above the wallet balance', () => {
    const balance = 300n * ONE;
    expect(donateAmountError({ amount: 400n * ONE, mode: 'donate', remaining, balance })).toBe(
      `Your wallet holds 300 ${config.tokenSymbol}`,
    );
  });

  it('keeps the native XLM reserve for gifts but not pledges', () => {
    const balance = XLM_SAFE_BALANCE_FLOOR + 50n * ONE;
    expect(
      donateAmountError({
        amount: 51n * ONE,
        mode: 'donate',
        remaining,
        balance,
        native: true,
      }),
    ).toBe(
      `Keep at least 1.01 ${config.tokenSymbol} ${config.tokenSymbol} for the reserve and fees`,
    );
    expect(
      donateAmountError({
        amount: 51n * ONE,
        mode: 'pledge',
        remaining,
        balance,
        native: true,
      }),
    ).toBeNull();
  });

  it('accepts a valid gift and pledge', () => {
    expect(
      donateAmountError({
        amount: 50n * ONE,
        mode: 'donate',
        remaining,
        balance: 200n * ONE,
        native: false,
      }),
    ).toBeNull();
    expect(
      donateAmountError({ amount: 900n * ONE, mode: 'pledge', remaining, balance: 200n * ONE }),
    ).toBeNull();
  });
});

describe('needsPledgeAllowance', () => {
  it('asks for approval only when a valid pledge exceeds the current allowance', () => {
    expect(
      needsPledgeAllowance({
        mode: 'pledge',
        amount: 50n * ONE,
        invalid: null,
        allowance: 10n * ONE,
      }),
    ).toBe(true);
    expect(
      needsPledgeAllowance({
        mode: 'pledge',
        amount: 50n * ONE,
        invalid: null,
        allowance: 80n * ONE,
      }),
    ).toBe(false);
    expect(
      needsPledgeAllowance({ mode: 'pledge', amount: 50n * ONE, invalid: null, allowance: null }),
    ).toBe(false);
    expect(
      needsPledgeAllowance({
        mode: 'pledge',
        amount: 50n * ONE,
        invalid: 'Enter an amount greater than zero',
        allowance: 10n * ONE,
      }),
    ).toBe(false);
    expect(
      needsPledgeAllowance({
        mode: 'donate',
        amount: 50n * ONE,
        invalid: null,
        allowance: 10n * ONE,
      }),
    ).toBe(false);
  });
});

describe('transactionSuccessMessage', () => {
  it('describes each completed action with the amount', () => {
    const amount = 25n * ONE;
    expect(transactionSuccessMessage('donate', amount)).toContain('is now in escrow');
    expect(transactionSuccessMessage('approve', amount)).toContain('Allowance approved');
    expect(transactionSuccessMessage('pledge', amount)).toContain('Pledge of');
    expect(transactionSuccessMessage('cancel', amount)).toBe('Pledge cancelled.');
  });
});

describe('pledge helpers', () => {
  it('labels active, cancelled and fulfilled pledges', () => {
    expect(pledgeStatusLabel(basePledge)).toBe('Active');
    expect(pledgeStatusLabel({ ...basePledge, active: false, pulledAmount: 10n * ONE })).toBe(
      'Cancelled',
    );
    expect(pledgeStatusLabel({ ...basePledge, active: false, pulledAmount: 100n * ONE })).toBe(
      'Fulfilled',
    );
  });

  it('matches a pledge to its campaign and donor', () => {
    expect(isOwnPledge(basePledge, '1', 'GDONOR')).toBe(true);
    expect(isOwnPledge(basePledge, '2', 'GDONOR')).toBe(false);
    expect(isOwnPledge(basePledge, '1', 'GOTHER')).toBe(false);
  });

  it('accepts only numeric pledge IDs', () => {
    expect(pledgeLookupValidation(' 12 ')).toBeNull();
    expect(pledgeLookupValidation('abc')).toBe('Enter a numeric pledge ID.');
    expect(pledgeLookupValidation('')).toBe('Enter a numeric pledge ID.');
  });

  it('stores and reads pledge IDs per campaign and donor without duplicates', () => {
    vi.stubGlobal('window', { localStorage: memoryStorage() });
    const key = pledgeStorageKey('1', 'GDONOR');
    expect(key).toBe('aidline:pledges:1:GDONOR');
    expect(readStoredPledgeIds('1', 'GDONOR')).toEqual([]);

    saveStoredPledgeId('1', 'GDONOR', '2');
    saveStoredPledgeId('1', 'GDONOR', '3');
    saveStoredPledgeId('1', 'GDONOR', '2');
    expect(readStoredPledgeIds('1', 'GDONOR')).toEqual(['3', '2']);
    expect(readStoredPledgeIds('1', 'GOTHER')).toEqual([]);
  });

  it('ignores malformed stored pledge data', () => {
    const storage = memoryStorage();
    storage.setItem(pledgeStorageKey('1', 'GDONOR'), '{bad');
    vi.stubGlobal('window', { localStorage: storage });
    expect(readStoredPledgeIds('1', 'GDONOR')).toEqual([]);

    storage.setItem(pledgeStorageKey('1', 'GDONOR'), JSON.stringify({ id: 1 }));
    expect(readStoredPledgeIds('1', 'GDONOR')).toEqual([]);
  });

  it('does not touch storage outside the browser', () => {
    expect(readStoredPledgeIds('1', 'GDONOR')).toEqual([]);
    expect(() => saveStoredPledgeId('1', 'GDONOR', '1')).not.toThrow();
  });
});

describe('readPledgeAllowance', () => {
  it('returns the allowance it read', async () => {
    await expect(readPledgeAllowance(async () => 25n * ONE)).resolves.toEqual({
      status: 'loaded',
      allowance: 25n * ONE,
    });
  });

  it('reports a failed RPC read as failed, not as a missing allowance', async () => {
    const read = vi.fn(async (): Promise<bigint | null> => {
      throw new Error('fetch failed');
    });
    await expect(readPledgeAllowance(read)).resolves.toEqual({ status: 'failed' });
  });
});

describe('pledgeSubmitAction', () => {
  const amount = 50n * ONE;

  it('asks for neither an approval nor a pledge after a failed allowance read', async () => {
    const allowance = await readPledgeAllowance(async () => {
      throw new Error('RPC timeout');
    });
    expect(pledgeSubmitAction({ amount, invalid: null, allowance })).toBe('check-allowance');
  });

  it('asks for approval when the read allowance is too small', () => {
    expect(
      pledgeSubmitAction({
        amount,
        invalid: null,
        allowance: { status: 'loaded', allowance: 10n * ONE },
      }),
    ).toBe('approve');
  });

  it('creates the pledge when the read allowance covers it', () => {
    expect(
      pledgeSubmitAction({
        amount,
        invalid: null,
        allowance: { status: 'loaded', allowance: 80n * ONE },
      }),
    ).toBe('pledge');
  });
});
