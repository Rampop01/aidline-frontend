import type { Decorator } from '@storybook/nextjs-vite';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { mocked } from 'storybook/test';

import { useWallet, type WalletContextValue } from '@/components/wallet/WalletProvider';
import { api, type CampaignDetail, type DonorHistory } from '@/lib/api';
import { config } from '@/lib/config';
import { FiatContext, type FiatContextValue } from '@/lib/fiat';
import { contributionOf, getPledge, isContractPaused, tokenAllowance } from '@/lib/stellar/balance';
import { useTx, type TxState } from '@/lib/useTx';

// Public test fixtures only. No wallet kit or real provider is mounted.
const ADDRESS = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';
const READ_FAILURE_ADDRESS = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
const UNIT = 10n ** BigInt(config.tokenDecimals);
const HASH = '0'.repeat(64);
const noop = () => {};

export const panelCampaign: CampaignDetail = {
  id: 'storybook-donate',
  kind: 'emergency',
  status: 'active',
  creator: ADDRESS,
  beneficiary: ADDRESS,
  verifier: ADDRESS,
  goal: String(1000n * UNIT),
  raised: String(400n * UNIT),
  released: String(100n * UNIT),
  milestones: [],
  milestonesReleased: 1,
  deadline: '2027-01-01T00:00:00Z',
  metadataUri: '',
  createdAt: '2026-12-01T00:00:00Z',
  donorCount: 4,
  metadata: null,
};

const history: DonorHistory = {
  address: ADDRESS,
  totalDonated: String(200n * UNIT),
  campaignsSupported: 2,
  donations: ['storybook-refundable', 'storybook-refunded'].map((campaignId) => ({
    campaignId,
    donor: ADDRESS,
    amount: String(100n * UNIT),
    txHash: HASH,
    createdAt: '2026-12-01T00:00:00Z',
    campaignTitle: null,
    kind: 'emergency',
    goal: panelCampaign.goal,
    raised: panelCampaign.raised,
    released: panelCampaign.released,
  })),
  refunds: [
    {
      campaignId: 'storybook-refunded',
      amount: String(75n * UNIT),
      txHash: HASH,
      createdAt: '2026-12-02T00:00:00Z',
    },
  ],
};

const fakeDonor: typeof api.donor = async (address) => {
  if (address === READ_FAILURE_ADDRESS) throw new Error('Storybook: donor read failed');
  return history;
};

// Dispatch by fixture ID, so multiple stories can also render together in Docs.
const fakeContribution: typeof contributionOf = async (campaignId) =>
  ['storybook-refundable', 'storybook-refunded'].includes(campaignId) ? 100n * UNIT : 0n;

const fakeFiat: FiatContextValue = {
  currency: 'USD',
  setCurrency: noop,
  rates: null,
  loading: false,
  error: false,
  formatFiat: () => null,
};

type TxValue = ReturnType<typeof useTx>;
const StoryTxContext = createContext<TxValue | null>(null);
const StoryWalletContext = createContext<WalletContextValue | null>(null);

function useStoryWallet(): WalletContextValue {
  const value = useContext(StoryWalletContext);
  if (!value) throw new Error('Panel stories require panelStoryDecorator.');
  return value;
}

function useStoryTx(): TxValue {
  const value = useContext(StoryTxContext);
  if (!value) throw new Error('Panel stories require panelStoryDecorator.');
  return value;
}

interface PanelScenario {
  connected?: boolean;
  wrongNetwork?: boolean;
  readFailure?: boolean;
  transaction?: TxState;
}

function PanelFrame({ scenario, children }: { scenario: PanelScenario; children: ReactNode }) {
  const [state, setState] = useState<TxState>({ phase: 'idle' });
  const run = useCallback<TxValue['run']>(async () => {
    // Deliberately never invoke send/synced: clicking a story cannot submit a transaction.
    setState(scenario.transaction ?? { phase: 'done', hash: HASH });
    return null;
  }, [scenario.transaction]);
  const reset = useCallback(() => setState({ phase: 'idle' }), []);
  const tx = useMemo(
    () => ({ state, run, reset, busy: !['idle', 'done', 'error'].includes(state.phase) }),
    [state, run, reset],
  );
  const address =
    scenario.connected === false ? null : scenario.readFailure ? READ_FAILURE_ADDRESS : ADDRESS;
  const wallet: WalletContextValue = {
    state: address
      ? { status: 'connected', address, walletName: 'Storybook wallet' }
      : { status: 'disconnected' },
    address,
    balance: address ? 1000n * UNIT : null,
    connect: async () => {},
    disconnect: async () => {},
    refreshBalance: noop,
    sign: async () => {
      throw new Error('Storybook cannot sign transactions.');
    },
    error: null,
    clearError: noop,
    isWrongNetwork: Boolean(scenario.wrongNetwork),
    networkPassphrase: null,
    checkNetwork: async () => {},
  };

  return (
    <StoryWalletContext.Provider value={wallet}>
      <FiatContext.Provider value={fakeFiat}>
        <StoryTxContext.Provider value={tx}>
          <div className="w-full max-w-md">{children}</div>
        </StoryTxContext.Provider>
      </FiatContext.Provider>
    </StoryWalletContext.Provider>
  );
}

/** Shared by both panels; the preview's theme toolbar applies to every scenario. */
export const panelStoryDecorator: Decorator = (Story, context) => {
  mocked(api.donor).mockImplementation(fakeDonor);
  mocked(api.campaign).mockResolvedValue(panelCampaign);
  mocked(contributionOf).mockImplementation(fakeContribution);
  mocked(tokenAllowance).mockResolvedValue(1000n * UNIT);
  mocked(getPledge).mockResolvedValue(null);
  mocked(isContractPaused).mockResolvedValue(false);
  mocked(useWallet).mockImplementation(useStoryWallet);
  mocked(useTx).mockImplementation(useStoryTx);

  return (
    <PanelFrame key={context.id} scenario={context.parameters.panel ?? {}}>
      <Story />
    </PanelFrame>
  );
};
