import type { Metadata } from 'next';
import { Suspense } from 'react';
import Script from 'next/script';

import { I18nProvider } from '@/components/i18n/I18nProvider';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { WalletProvider } from '@/components/wallet/WalletProvider';
import { api } from '@/lib/api';
import { config } from '@/lib/config';
import { FiatProvider } from '@/lib/fiat';
import { THEME_INIT_SCRIPT } from '@/lib/theme';
import { translate } from '@/i18n';
import { getRequestLocale } from '@/i18n/server';

import { newsreader, plexMono, plexSans } from './fonts';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    // Resolves relative canonical, Open Graph and image URLs against the site origin.
    metadataBase: new URL(config.siteUrl),
    title: {
      default: translate(locale, 'meta.site.title'),
      template: '%s · Aidline',
    },
    description: translate(locale, 'meta.site.description'),
    manifest: '/manifest.webmanifest',
    icons: {
      apple: [{ url: '/brand/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
  };
}

/** Quiet site-wide notice when the indexer is behind; never blocks page render. */
async function StaleNotice() {
  try {
    const health = await api.health();
    const stale = health.stale === true || health.status === 'stale';
    if (!stale) return null;
  } catch {
    return null;
  }
  return (
    <p
      role="status"
      className="border-b border-rule bg-paper px-4 py-2 text-center text-[0.8125rem] text-ink-muted"
    >
      Figures may be behind the blockchain. The indexer has not synced recently.
    </p>
  );
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const locale = await getRequestLocale();
  return (
    <html
      lang={locale}
      className={`${newsreader.variable} ${plexSans.variable} ${plexMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <I18nProvider>
          <FiatProvider>
            <WalletProvider>
              <ServiceWorkerRegister />
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-ink focus:bg-paper focus:px-4 focus:py-2"
              >
                Skip to main content
              </a>
              <Suspense fallback={null}>
                <StaleNotice />
              </Suspense>
              <SiteHeader />
              <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
                {children}
              </main>
              <SiteFooter />
            </WalletProvider>
          </FiatProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
