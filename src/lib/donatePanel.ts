import { config } from './config';
import { isNativeToken, reserveShortfall, XLM_SAFE_BALANCE_FLOOR } from './donationReserve';
import { formatAmount } from './format';
import type { Pledge } from './stellar/balance';

export type DonateMode = 'donate' | 'pledge';
export type DonateAction = 'donate' | 'approve' | 'pledge' | 'cancel';

export const DONATE_PRESETS = ['10', '50', '100'] as const;

export function pledgeStorageKey(campaignId: string, donor: string): string {
  return `aidline:pledges:${campaignId}:${donor}`;
}

export function readStoredPledgeIds(campaignId: string, donor: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(pledgeStorageKey(campaignId, donor));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveStoredPledgeId(campaignId: string, donor: string, pledgeId: string) {
  if (typeof window === 'undefined') return;
  try {
    const existing = readStoredPledgeIds(campaignId, donor);
    if (!existing.includes(pledgeId)) {
      window.localStorage.setItem(
        pledgeStorageKey(campaignId, donor),
        JSON.stringify([pledgeId, ...existing]),
      );
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function pledgeStatusLabel(pledge: Pledge): string {
  if (!pledge.active) {
    return pledge.pulledAmount >= pledge.pledgedAmount ? 'Fulfilled' : 'Cancelled';
  }
  return 'Active';
}

export function isOwnPledge(pledge: Pledge, campaignId: string, donor: string): boolean {
  return pledge.campaignId === campaignId && pledge.donor === donor;
}

export function pledgeLookupValidation(id: string): string | null {
  return /^\d+$/.test(id.trim()) ? null : 'Enter a numeric pledge ID.';
}

export function donateAmountError({
  amount,
  mode,
  remaining,
  balance,
  native = isNativeToken(),
}: {
  amount: bigint | null;
  mode: DonateMode;
  remaining: bigint;
  balance: bigint | null;
  native?: boolean;
}): string | null {
  if (amount === null) return 'Enter an amount like 25 or 12.5';
  if (amount <= 0n) return 'Enter an amount greater than zero';
  if (mode === 'donate' && amount > remaining) {
    return `Only ${formatAmount(remaining)} is still needed`;
  }
  if (mode === 'donate' && balance !== null && amount > balance) {
    return `Your wallet holds ${formatAmount(balance)}`;
  }
  if (mode === 'donate' && reserveShortfall(amount, balance, { native }) !== null) {
    return `Keep at least ${formatAmount(XLM_SAFE_BALANCE_FLOOR)} ${config.tokenSymbol} for the reserve and fees`;
  }
  return null;
}

export function needsPledgeAllowance({
  mode,
  amount,
  invalid,
  allowance,
}: {
  mode: DonateMode;
  amount: bigint | null;
  invalid: string | null;
  allowance: bigint | null;
}): boolean {
  return (
    mode === 'pledge' && amount !== null && !invalid && allowance !== null && allowance < amount
  );
}

/** The outcome of reading the donor's token allowance for the pledge contract. */
export type AllowanceRead = { status: 'loaded'; allowance: bigint | null } | { status: 'failed' };

/**
 * Reads the allowance and keeps a failed read apart from a missing allowance,
 * so an RPC error never looks like "nothing approved yet".
 */
export async function readPledgeAllowance(
  read: () => Promise<bigint | null>,
): Promise<AllowanceRead> {
  try {
    return { status: 'loaded', allowance: await read() };
  } catch {
    return { status: 'failed' };
  }
}

export type PledgeSubmitAction = 'approve' | 'pledge' | 'check-allowance';

/**
 * What the pledge form's submit button does. While the allowance is unknown
 * it asks for neither an approval nor a pledge, so the donor never pays a fee
 * for an approval they may already have.
 */
export function pledgeSubmitAction({
  amount,
  invalid,
  allowance,
}: {
  amount: bigint | null;
  invalid: string | null;
  allowance: AllowanceRead;
}): PledgeSubmitAction {
  if (allowance.status === 'failed') return 'check-allowance';
  return needsPledgeAllowance({ mode: 'pledge', amount, invalid, allowance: allowance.allowance })
    ? 'approve'
    : 'pledge';
}

export function transactionSuccessMessage(action: DonateAction, amount: bigint): string {
  switch (action) {
    case 'donate':
      return `Thank you. ${formatAmount(amount)} is now in escrow for this campaign.`;
    case 'approve':
      return `Allowance approved for ${formatAmount(amount)}. You can now create your pledge.`;
    case 'pledge':
      return `Pledge of ${formatAmount(amount)} created. Funds will be pulled as milestones are verified.`;
    case 'cancel':
      return 'Pledge cancelled.';
  }
}
