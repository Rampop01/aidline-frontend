import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useEffect, useState } from 'react';

import { useOptionalWallet, type WalletContextValue } from '@/components/wallet/WalletProvider';
import { loadBackedCampaigns } from '@/lib/backed';
import { useBackedCampaigns } from '@/lib/useBackedCampaigns';

vi.mock('react', () => ({ useEffect: vi.fn(), useState: vi.fn() }));
vi.mock('@/components/wallet/WalletProvider', () => ({ useOptionalWallet: vi.fn() }));
vi.mock('@/lib/backed', () => ({ loadBackedCampaigns: vi.fn() }));

type Effect = () => void | (() => void);
type Loaded = { address: string; ids: ReadonlySet<string> } | null;

function deferred() {
  let resolve!: (ids: Set<string>) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Set<string>>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// The repository uses Vitest's Node environment and has no DOM renderer dependency.
// Capture only the hook's state and effect boundaries; exercise its real async work,
// return value and cleanup, including out-of-order requests.
function hookHarness() {
  let loaded: Loaded = null;
  let effect: Effect | undefined;
  let cleanup: ReturnType<Effect>;
  let dependencies: readonly unknown[] | undefined;
  const setLoaded = vi.fn((next: Loaded) => {
    loaded = next;
  });

  vi.mocked(useState).mockImplementation(() => [loaded, setLoaded] as ReturnType<typeof useState>);
  vi.mocked(useEffect).mockImplementation((next, deps) => {
    if (!dependencies || deps?.some((value, index) => value !== dependencies?.[index])) {
      effect = next;
      dependencies = deps;
    }
  });

  return {
    setLoaded,
    render: function HookProbe(address: string | null, provider = true) {
      // No wallet method can run: this hook only consumes the address.
      vi.mocked(useOptionalWallet).mockReturnValue(
        provider ? ({ address } as WalletContextValue) : null,
      );
      const result = useBackedCampaigns();
      if (effect) {
        cleanup?.();
        cleanup = effect();
        effect = undefined;
      }
      return result;
    },
    unmount() {
      cleanup?.();
      cleanup = undefined;
    },
  };
}

describe('useBackedCampaigns', () => {
  let hook: ReturnType<typeof hookHarness>;

  beforeEach(() => {
    vi.resetAllMocks();
    // A missed mock must fail instead of making an external request.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        throw new Error('Unexpected fetch');
      }),
    );
    hook = hookHarness();
  });

  afterEach(() => {
    hook.unmount();
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it.each([
    ['outside a wallet provider', false],
    ['with a disconnected wallet', true],
  ])('returns unknown %s without loading history', (_, provider) => {
    expect(hook.render(null, provider)).toBeNull();
    expect(loadBackedCampaigns).not.toHaveBeenCalled();
    expect(hook.setLoaded).not.toHaveBeenCalled();
  });

  it('returns unknown while loading, then the exact backed set for the connected wallet', async () => {
    const request = deferred();
    const ids = new Set(['1', '4']);
    vi.mocked(loadBackedCampaigns).mockReturnValue(request.promise);

    expect(hook.render('GA')).toBeNull();
    expect(loadBackedCampaigns).toHaveBeenCalledExactlyOnceWith('GA');
    expect(hook.setLoaded).not.toHaveBeenCalled();

    request.resolve(ids);
    await request.promise;

    expect(hook.render('GA')).toBe(ids);
    expect(loadBackedCampaigns).toHaveBeenCalledTimes(1);
  });

  it('distinguishes a wallet that backed nothing from an unknown wallet', async () => {
    const ids = new Set<string>();
    vi.mocked(loadBackedCampaigns).mockResolvedValue(ids);

    expect(hook.render('GNEW')).toBeNull();
    await Promise.resolve();

    expect(hook.render('GNEW')).toBe(ids);
    expect(hook.render('GNEW')?.size).toBe(0);
  });

  it('keeps the result unknown when loading history rejects', async () => {
    const request = deferred();
    vi.mocked(loadBackedCampaigns).mockReturnValue(request.promise);
    hook.render('GA');

    request.reject(new Error('API unavailable'));
    await request.promise.catch(() => {});

    expect(hook.render('GA')).toBeNull();
    expect(hook.setLoaded).not.toHaveBeenCalled();
  });

  it('hides the old wallet marks immediately and loads the next wallet separately', async () => {
    const a = new Set(['1']);
    const b = deferred();
    vi.mocked(loadBackedCampaigns).mockResolvedValueOnce(a).mockReturnValueOnce(b.promise);
    hook.render('GA');
    await Promise.resolve();
    expect(hook.render('GA')).toBe(a);

    expect(hook.render('GB')).toBeNull();
    expect(vi.mocked(loadBackedCampaigns).mock.calls).toEqual([['GA'], ['GB']]);
    const ids = new Set(['2']);
    b.resolve(ids);
    await b.promise;

    expect(hook.render('GB')).toBe(ids);
  });

  it('never shows the previous wallet marks if the next wallet read fails', async () => {
    const b = deferred();
    vi.mocked(loadBackedCampaigns)
      .mockResolvedValueOnce(new Set(['1']))
      .mockReturnValueOnce(b.promise);
    hook.render('GA');
    await Promise.resolve();

    expect(hook.render('GB')).toBeNull();
    b.reject(new Error('Next wallet read failed'));
    await b.promise.catch(() => {});

    expect(hook.render('GB')).toBeNull();
    expect(hook.setLoaded).toHaveBeenCalledTimes(1);
  });

  it('hides loaded marks on disconnect and does not start an anonymous read', async () => {
    vi.mocked(loadBackedCampaigns).mockResolvedValue(new Set(['1']));
    hook.render('GA');
    await Promise.resolve();
    expect(hook.render('GA')?.has('1')).toBe(true);

    expect(hook.render(null)).toBeNull();
    expect(loadBackedCampaigns).toHaveBeenCalledTimes(1);
  });

  it('ignores an old wallet request that resolves after the new wallet request', async () => {
    const a = deferred();
    const b = deferred();
    vi.mocked(loadBackedCampaigns).mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    hook.render('GA');
    expect(hook.render('GB')).toBeNull();
    const ids = new Set(['2']);
    b.resolve(ids);
    await b.promise;
    expect(hook.render('GB')).toBe(ids);

    a.resolve(new Set(['1']));
    await a.promise;

    expect(hook.render('GB')).toBe(ids);
    expect(hook.setLoaded).toHaveBeenCalledTimes(1);
  });

  it('does not let an old wallet failure disturb the new wallet result', async () => {
    const a = deferred();
    const ids = new Set(['2']);
    vi.mocked(loadBackedCampaigns).mockReturnValueOnce(a.promise).mockResolvedValueOnce(ids);
    hook.render('GA');
    hook.render('GB');
    await Promise.resolve();

    a.reject(new Error('Old wallet read failed'));
    await a.promise.catch(() => {});

    expect(hook.render('GB')).toBe(ids);
    expect(hook.setLoaded).toHaveBeenCalledTimes(1);
  });

  it.each(['disconnect', 'unmount'])(
    'ignores a request that completes after %s',
    async (action) => {
      const request = deferred();
      vi.mocked(loadBackedCampaigns).mockReturnValue(request.promise);
      hook.render('GA');
      if (action === 'disconnect') hook.render(null);
      else hook.unmount();

      request.resolve(new Set(['1']));
      await request.promise;

      expect(hook.setLoaded).not.toHaveBeenCalled();
    },
  );

  it('handles a rejection after unmount without updating state or leaking a rejection', async () => {
    const request = deferred();
    vi.mocked(loadBackedCampaigns).mockReturnValue(request.promise);
    hook.render('GA');
    hook.unmount();

    request.reject(new Error('Read failed after unmount'));
    await request.promise.catch(() => {});

    expect(hook.setLoaded).not.toHaveBeenCalled();
  });
});
