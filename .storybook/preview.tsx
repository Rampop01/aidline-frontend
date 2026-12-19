import type { Preview } from '@storybook/nextjs-vite';
import { useEffect, type ReactNode } from 'react';
import { fn, mocked, sb } from 'storybook/test';

import { I18nProvider } from '../src/components/i18n/I18nProvider';
import { useWallet } from '../src/components/wallet/WalletProvider';
import { isLocale, LOCALE_STORAGE_KEY, type Locale } from '../src/i18n';
import type { Campaign } from '../src/lib/api';
import {
  getBondRequirement,
  getBondWithdrawDelay,
  getVerifierBond,
  isContractPaused,
  type VerifierBond,
} from '../src/lib/stellar/balance';
import { useTx } from '../src/lib/useTx';
import { fetchActiveCampaigns } from '../src/lib/verifierQueue';

import '../src/app/globals.css';

// Stories never reach a wallet, the API or the chain: these modules are replaced with test doubles.
sb.mock('../src/components/wallet/WalletProvider.tsx');
sb.mock('../src/lib/stellar/balance.ts');
sb.mock('../src/lib/useTx.ts');
sb.mock('../src/lib/verifierQueue.ts', { spy: true });
// Keep pure helpers such as donorPosition intact while panel decorators fake reads.
sb.mock('../src/lib/api.ts', { spy: true });
sb.mock('../src/lib/stellar/tx.ts');

const TEST_ADDRESS = 'GVERIFIER1234567890ABCDEF1234567890ABCDEF1234567890A';

function ThemeFrame({ theme, children }: { theme: 'light' | 'dark'; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  return (
    <div
      data-theme={theme}
      className={
        theme === 'dark' ? 'bg-[#14130F] text-[#F1EBDD] p-6' : 'bg-[#F6F1E7] text-[#1B1A17] p-6'
      }
    >
      {children}
    </div>
  );
}

type WalletValue = ReturnType<typeof useWallet>;

interface WalletParameters {
  status?: 'loading' | 'disconnected' | 'connected';
  address?: string;
  balance?: bigint | null;
}

function fakeWallet(options: WalletParameters = {}): WalletValue {
  const status = options.status ?? 'connected';
  const address = status === 'connected' ? (options.address ?? TEST_ADDRESS) : null;
  const state =
    status === 'connected'
      ? ({ status: 'connected', address: address as string, walletName: 'Example wallet' } as const)
      : status === 'loading'
        ? ({ status: 'loading' } as const)
        : ({ status: 'disconnected' } as const);

  return {
    state,
    address,
    balance: options.balance ?? 100_000_000_000n,
    connect: fn(async () => {}),
    disconnect: fn(async () => {}),
    refreshBalance: fn(),
    sign: fn(async (txXdr: string) => txXdr),
    error: null,
    clearError: fn(),
    isWrongNetwork: false,
    networkPassphrase: null,
    checkNetwork: fn(async () => {}),
  };
}

type TxValue = ReturnType<typeof useTx>;

const idleTx: TxValue = {
  state: { phase: 'idle' },
  run: fn(async () => null) as unknown as TxValue['run'],
  reset: fn(),
  busy: false,
};

interface VerifierBondParameters {
  requirement?: string;
  withdrawDelay?: number;
  bond?: VerifierBond | null;
}

const DEFAULT_BOND_PARAMETERS: Required<VerifierBondParameters> = {
  requirement: '100000000',
  withdrawDelay: 7 * 24 * 60 * 60,
  bond: null,
};

interface VerifierQueueParameters {
  campaigns?: Campaign[];
  error?: boolean;
}

const preview: Preview = {
  initialGlobals: { theme: 'light' },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: 'light',
      values: [
        { name: 'light', value: '#F6F1E7' },
        { name: 'dark', value: '#14130F' },
      ],
    },
  },
  globalTypes: {
    theme: {
      description: 'Global theme for components',
      defaultValue: 'light',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light Theme' },
          { value: 'dark', title: 'Dark Theme' },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
      const requestedLocale = context.parameters.locale;
      const locale: Locale = isLocale(requestedLocale) ? requestedLocale : 'en';

      // Each story can describe its fake wallet, bond reads and verifier queue through parameters.
      const walletParameters = (context.parameters.wallet ?? {}) as WalletParameters;
      const bondParameters = {
        ...DEFAULT_BOND_PARAMETERS,
        ...((context.parameters.verifierBond ?? {}) as VerifierBondParameters),
      };
      const queueParameters = (context.parameters.verifierQueue ?? {}) as VerifierQueueParameters;

      mocked(useWallet).mockReturnValue(fakeWallet(walletParameters));
      mocked(useTx).mockReturnValue(idleTx);
      mocked(getBondRequirement).mockResolvedValue(BigInt(bondParameters.requirement));
      mocked(getBondWithdrawDelay).mockResolvedValue(bondParameters.withdrawDelay);
      mocked(getVerifierBond).mockResolvedValue(bondParameters.bond);
      mocked(isContractPaused).mockResolvedValue(false);
      if (queueParameters.error) {
        mocked(fetchActiveCampaigns).mockRejectedValue(
          new Error('The Aidline API is not responding.'),
        );
      } else {
        mocked(fetchActiveCampaigns).mockResolvedValue(queueParameters.campaigns ?? []);
      }

      if (typeof document !== 'undefined') {
        // The design tokens switch on the root element, so the theme has to live there.
        document.documentElement.dataset.theme = theme;
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
        } catch {
          // Storage can be blocked in private browsing; the default language still renders.
        }
      }

      return (
        <ThemeFrame theme={theme}>
          <I18nProvider key={locale}>
            <Story />
          </I18nProvider>
        </ThemeFrame>
      );
    },
  ],
};

export default preview;
