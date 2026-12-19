'use client';

import { TxStatus } from '@/components/ui/TxStatus';
import { formatAmount } from '@/lib/format';
import type { TxState } from '@/lib/useTx';

export function SubmitBar({
  walletConnected,
  busy,
  uploading,
  rateLimited,
  goal,
  formError,
  txState,
  onConnect,
}: {
  walletConnected: boolean;
  busy: boolean;
  uploading: boolean;
  rateLimited: boolean;
  goal: bigint | null;
  formError: string | null;
  txState: TxState;
  onConnect: () => Promise<void>;
}) {
  return (
    <div className="border-t-2 border-ink pt-6">
      {walletConnected ? (
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          disabled={busy || uploading || rateLimited}
        >
          Create campaign{goal !== null ? ` for ${formatAmount(goal)}` : ''}
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => void onConnect()}>
          Connect wallet to continue
        </button>
      )}
      {formError && (
        <p role="alert" className="mt-4 text-danger">
          {formError}
        </p>
      )}
      <TxStatus state={txState} success="Campaign created. Taking you to its page." />
    </div>
  );
}
