import { afterEach, describe, expect, it, vi } from 'vitest';

import { isTheme, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from '@/lib/theme';

function runInitScript(
  stored: string | null,
  options: { getItem?: () => string | null; dataset?: Record<string, string> } = {},
) {
  const dataset = options.dataset ?? {};
  const getItem = options.getItem ?? vi.fn(() => stored);
  vi.stubGlobal('localStorage', { getItem });
  vi.stubGlobal('document', { documentElement: { dataset } });
  expect(() => new Function(THEME_INIT_SCRIPT)()).not.toThrow();
  return { dataset, getItem };
}

afterEach(() => vi.unstubAllGlobals());

describe('isTheme', () => {
  it('accepts only light and dark', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });
});

describe('THEME_INIT_SCRIPT', () => {
  it('applies a saved dark theme before first paint', () => {
    const { dataset, getItem } = runInitScript('dark');
    expect(getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
    expect(dataset.theme).toBe('dark');
  });

  it('applies a saved light theme', () => {
    const { dataset } = runInitScript('light');
    expect(dataset.theme).toBe('light');
  });

  it('leaves the theme alone when nothing is stored', () => {
    const { dataset } = runInitScript(null);
    expect(dataset.theme).toBeUndefined();
    expect(Object.keys(dataset)).toEqual([]);
  });

  it('ignores a stored value that is not a supported theme', () => {
    const { dataset } = runInitScript('sepia');
    expect(dataset.theme).toBeUndefined();
  });

  it('does not throw when reading storage is blocked', () => {
    const { dataset } = runInitScript(null, {
      getItem: () => {
        throw new Error('storage blocked');
      },
    });
    expect(dataset.theme).toBeUndefined();
  });

  it('does not throw when setting the theme fails', () => {
    const dataset: Record<string, string> = {};
    Object.defineProperty(dataset, 'theme', {
      set() {
        throw new Error('document blocked');
      },
      configurable: true,
    });
    const { dataset: result } = runInitScript('dark', { dataset });
    expect(result.theme).toBeUndefined();
  });
});
