import type { CampaignDetail, DonationReceipt } from '@/lib/api';

export interface ReceiptCampaignTotals {
  raised: string | undefined;
  released: string | undefined;
  refunded: string;
}

/**
 * The campaign totals a donation receipt shows. Each falls back from the
 * receipt to the loaded campaign to the campaign embedded in the receipt.
 * `raised` never falls back to the goal: a shared receipt must not present
 * the target as money already raised.
 */
export function receiptCampaignTotals(
  receipt: DonationReceipt,
  campaign: Pick<CampaignDetail, 'raised' | 'released' | 'refunded'> | null | undefined,
): ReceiptCampaignTotals {
  return {
    raised: receipt.raised ?? campaign?.raised ?? receipt.campaign?.raised,
    released: receipt.released ?? campaign?.released ?? receipt.campaign?.released,
    refunded: receipt.refunded ?? campaign?.refunded ?? receipt.campaign?.refunded ?? '0',
  };
}
