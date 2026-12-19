'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { INTL_TAG } from '@/i18n';
import { formatDate, shortAddress } from '@/lib/format';

/** Looks like a rubber stamp on a document. See DESIGN.md. */
export function VerificationStamp({
  verifier,
  verifierName,
  date,
}: {
  verifier: string;
  verifierName?: string | null;
  date: string;
}) {
  const { locale, t } = useI18n();
  return (
    <span className="figure inline-flex items-center gap-2 border border-ink px-2 py-1 text-[0.6875rem] uppercase tracking-[0.06em] text-ink">
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M1 5.5L4 8.5L9 1.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </svg>
      {t('stamp.verified')} · {verifierName ?? shortAddress(verifier)} ·{' '}
      {formatDate(date, INTL_TAG[locale])}
    </span>
  );
}
