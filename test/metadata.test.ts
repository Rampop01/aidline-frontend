import { describe, expect, it } from 'vitest';

import { localeFromAcceptLanguage } from '@/i18n';
import { pageMetadata } from '@/i18n/metadata';

describe('localized page metadata', () => {
  it('translates the campaigns page title in each language', () => {
    expect(pageMetadata('en', 'meta.campaigns.title').title).toBe('Campaigns');
    expect(pageMetadata('fr', 'meta.campaigns.title').title).toBe('Campagnes');
    expect(pageMetadata('es', 'meta.campaigns.title').title).toBe('Campañas');
  });

  it('translates the description alongside the title', () => {
    expect(
      pageMetadata('en', 'meta.campaigns.title', {
        descriptionKey: 'meta.campaigns.description',
      }).description,
    ).toMatch(/Browse relief and climate campaigns/);
    expect(
      pageMetadata('fr', 'meta.receipt.title', {
        vars: { hash: 'abcd1234' },
        descriptionKey: 'meta.receipt.description',
      }),
    ).toMatchObject({
      title: 'Reçu de don abcd1234',
      description: 'Un justificatif partageable d’un don effectué via Aidline.',
    });
  });
});

describe('localeFromAcceptLanguage', () => {
  it('picks the best supported language from the header', () => {
    expect(localeFromAcceptLanguage('fr-FR,fr;q=0.9,en;q=0.8')).toBe('fr');
    expect(localeFromAcceptLanguage('de-DE,es;q=0.5')).toBe('es');
    expect(localeFromAcceptLanguage('de-DE,en;q=0.9')).toBe('en');
  });

  it('skips languages with zero quality and falls back to English', () => {
    expect(localeFromAcceptLanguage('es;q=0, fr;q=0.5')).toBe('fr');
    expect(localeFromAcceptLanguage('de-DE')).toBe('en');
    expect(localeFromAcceptLanguage(null)).toBe('en');
    expect(localeFromAcceptLanguage('')).toBe('en');
  });
});
