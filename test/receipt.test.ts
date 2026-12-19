import { describe, expect, it } from 'vitest';

import type { CampaignDetail, DonationReceipt } from '@/lib/api';
import { receiptCampaignTotals } from '@/lib/receipt';

const receipt: DonationReceipt = {
  donor: 'GDONOR',
  amount: '250000000',
  txHash: 'abc123',
  createdAt: '2026-12-01T10:00:00.000Z',
  campaignId: '7',
};

const campaign = {
  goal: '10000000000',
  raised: '1500000000',
  released: '500000000',
  refunded: '0',
} satisfies Pick<CampaignDetail, 'goal' | 'raised' | 'released' | 'refunded'>;

describe('receiptCampaignTotals', () => {
  it('shows the amount raised, not the goal, when the receipt has no raised field', () => {
    const totals = receiptCampaignTotals(receipt, campaign);
    expect(totals.raised).toBe('1500000000');
    expect(totals.raised).not.toBe(campaign.goal);
  });

  it('falls back to the campaign embedded in the receipt', () => {
    const embedded = { ...campaign, raised: '42' } as CampaignDetail;
    expect(receiptCampaignTotals({ ...receipt, campaign: embedded }, null).raised).toBe('42');
  });

  it('prefers the totals on the receipt itself', () => {
    const totals = receiptCampaignTotals(
      { ...receipt, raised: '900', released: '100', refunded: '50' },
      campaign,
    );
    expect(totals).toEqual({ raised: '900', released: '100', refunded: '50' });
  });

  it('leaves raised unknown when nothing reports it', () => {
    expect(receiptCampaignTotals(receipt, null)).toEqual({
      raised: undefined,
      released: undefined,
      refunded: '0',
    });
  });
});
