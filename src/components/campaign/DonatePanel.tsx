'use client';

import { useCallback, useEffect, useState } from 'react';

import { TxStatus } from '@/components/ui/TxStatus';
import { useWallet } from '@/components/wallet/WalletProvider';
import { api, type CampaignDetail } from '@/lib/api';
import { clearBackedCache } from '@/lib/backed';
import { config } from '@/lib/config';
import { isNativeToken, XLM_SAFE_BALANCE_FLOOR } from '@/lib/donationReserve';
import {
  donateAmountError,
  isOwnPledge,
  pledgeLookupValidation,
  pledgeSubmitAction,
  readPledgeAllowance,
  readStoredPledgeIds,
  saveStoredPledgeId,
  transactionSuccessMessage,
  type AllowanceRead,
  type DonateAction,
  type DonateMode,
} from '@/lib/donatePanel';
import { useFiat } from '@/lib/fiat';
import { amountInput, capAmount, formatAmount, parseAmount } from '@/lib/format';
import { getPledge, tokenAllowance, type Pledge } from '@/lib/stellar/balance';
import { aidline } from '@/lib/stellar/tx';
import { useTx } from '@/lib/useTx';

import { DonateModeToggle } from './DonateModeToggle';
import { FullyFundedNotice } from './FullyFundedNotice';
import { GiftFlow } from './GiftFlow';
import { PledgeFlow } from './PledgeFlow';
import { PledgeLookup } from './PledgeLookup';
import { PledgeSummary } from './PledgeSummary';

export function DonatePanel({ campaign }: { campaign: CampaignDetail }) {
  const {
    address,
    state: wallet,
    balance,
    connect,
    sign,
    refreshBalance,
    isWrongNetwork,
  } = useWallet();
  const { state, run, reset, busy } = useTx();
  const { formatFiat } = useFiat();
  const [mode, setMode] = useState<DonateMode>('donate');
  const [input, setInput] = useState('50');
  const [lastAmount, setLastAmount] = useState<bigint>(0n);
  const [lastAction, setLastAction] = useState<DonateAction>('donate');
  const [allowance, setAllowance] = useState<AllowanceRead>({ status: 'loaded', allowance: null });
  const [pledges, setPledges] = useState<Pledge[]>([]);
  const [lookupId, setLookupId] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);

  const loadDonorPledgeState = useCallback(async () => {
    if (!address) {
      setAllowance({ status: 'loaded', allowance: null });
      setPledges([]);
      return;
    }
    const contractId = config.contractId;
    const [allow, ids] = await Promise.all([
      contractId
        ? readPledgeAllowance(() => tokenAllowance(address, contractId))
        : ({ status: 'loaded', allowance: null } satisfies AllowanceRead),
      Promise.resolve(readStoredPledgeIds(campaign.id, address)),
    ]);
    setAllowance(allow);
    if (ids.length === 0) {
      setPledges([]);
      return;
    }
    const loaded = await Promise.all(ids.map((id) => getPledge(id).catch(() => null)));
    setPledges(
      loaded.filter((p): p is Pledge => p !== null && isOwnPledge(p, campaign.id, address)),
    );
  }, [address, campaign.id]);

  useEffect(() => {
    void loadDonorPledgeState();
  }, [loadDonorPledgeState]);

  const remaining = BigInt(campaign.goal) - BigInt(campaign.raised);
  const nativeToken = isNativeToken();
  // Native XLM keeps a reserve, so only the spendable part may be donated.
  const spendable =
    balance === null ? null : nativeToken ? balance - XLM_SAFE_BALANCE_FLOOR : balance;
  const rest = capAmount(remaining, spendable !== null && spendable > 0n ? spendable : 0n);
  const restInput = amountInput(rest);
  const restLabel = formatAmount(rest, { maxFraction: config.tokenDecimals });
  const amount = parseAmount(input);
  const fiatEstimate = amount ? formatFiat(amount) : null;
  const invalid = donateAmountError({ amount, mode, remaining, balance, native: nativeToken });
  const pledgeAction = pledgeSubmitAction({ amount, invalid, allowance });

  const cancelPledge = async (pledgeId: string) => {
    if (!address) return;
    setLastAction('cancel');
    const res = await run((on) => aidline.cancelPledge(address, pledgeId, sign, on));
    if (res) await loadDonorPledgeState();
  };

  if (remaining <= 0n) {
    return <FullyFundedNotice pledges={pledges} busy={busy} onCancel={cancelPledge} />;
  }

  const donate = async () => {
    if (!address || amount === null || invalid) return;
    setLastAction('donate');
    setLastAmount(amount);
    const before = BigInt(campaign.raised);
    await run(
      (on) => aidline.donate(address, campaign.id, amount, sign, on),
      async () => BigInt((await api.campaign(campaign.id)).raised) > before,
    );
    refreshBalance();
    // So the campaign cards mark this one as backed the next time they load.
    clearBackedCache(address);
  };

  const approveForPledge = async () => {
    if (!address || amount === null || invalid) return;
    setLastAction('approve');
    setLastAmount(amount);
    const res = await run((on) => aidline.approveToken(address, amount, sign, on));
    if (res) await loadDonorPledgeState();
  };

  const createPledge = async () => {
    if (!address || amount === null || invalid) return;
    setLastAction('pledge');
    setLastAmount(amount);
    const res = await run((on) => aidline.createPledge(address, campaign.id, amount, sign, on));
    if (res) {
      if (res.value !== undefined && res.value !== null) {
        saveStoredPledgeId(campaign.id, address, String(res.value));
      }
      await loadDonorPledgeState();
    }
  };

  const handleLookup = async () => {
    if (!address) return;
    const validation = pledgeLookupValidation(lookupId);
    if (validation) {
      setLookupError(validation);
      return;
    }
    setLookupError(null);
    const found = await getPledge(lookupId.trim()).catch(() => null);
    if (!found || !isOwnPledge(found, campaign.id, address)) {
      setLookupError('No pledge with that ID was found for your wallet on this campaign.');
      return;
    }
    saveStoredPledgeId(campaign.id, address, found.pledgeId);
    setLookupId('');
    await loadDonorPledgeState();
  };

  const successMessage = transactionSuccessMessage(lastAction, lastAmount);
  const walletConnected = wallet.status === 'connected';

  return (
    <div className="space-y-6">
      <DonateModeToggle
        mode={mode}
        busy={busy}
        onModeChange={(next) => {
          setMode(next);
          reset();
        }}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === 'donate') {
            void donate();
          } else if (pledgeAction === 'approve') {
            void approveForPledge();
          } else if (pledgeAction === 'pledge') {
            void createPledge();
          }
        }}
      >
        {mode === 'donate' ? (
          <GiftFlow
            input={input}
            onInputChange={setInput}
            fiatEstimate={fiatEstimate}
            invalid={invalid}
            restInput={restInput}
            restLabel={restLabel}
            remaining={remaining}
            nativeToken={nativeToken}
            amount={amount}
            busy={busy}
            walletConnected={walletConnected}
            isWrongNetwork={isWrongNetwork}
            onConnect={connect}
          />
        ) : (
          <PledgeFlow
            input={input}
            onInputChange={setInput}
            fiatEstimate={fiatEstimate}
            invalid={invalid}
            restInput={restInput}
            restLabel={restLabel}
            amount={amount}
            allowance={allowance}
            address={address}
            campaignId={campaign.id}
            action={pledgeAction}
            onRetryAllowance={loadDonorPledgeState}
            busy={busy}
            walletConnected={walletConnected}
            isWrongNetwork={isWrongNetwork}
            onConnect={connect}
          />
        )}

        {walletConnected && isWrongNetwork && (
          <p className="mt-2 text-xs text-danger" role="status">
            Switch your wallet to {config.network} to continue.
          </p>
        )}

        <TxStatus state={state} success={successMessage} />
      </form>

      {walletConnected && address && (
        <div className="space-y-3 border-t border-rule pt-4">
          {pledges.length > 0 && (
            <PledgeSummary pledges={pledges} busy={busy} onCancel={cancelPledge} />
          )}

          {mode === 'pledge' && (
            <PledgeLookup
              lookupId={lookupId}
              onLookupIdChange={setLookupId}
              lookupError={lookupError}
              busy={busy}
              onCheck={handleLookup}
            />
          )}
        </div>
      )}
    </div>
  );
}
