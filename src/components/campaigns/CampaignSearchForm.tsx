'use client';

import Form from 'next/form';
import Link from 'next/link';

import { useI18n } from '@/components/i18n/I18nProvider';

/** Search form for the campaigns list. It lives in a client component so its copy can translate. */
export function CampaignSearchForm({
  q,
  hidden,
  clearHref,
}: {
  q?: string;
  hidden: Record<string, string>;
  clearHref?: string;
}) {
  const { t } = useI18n();
  return (
    <Form action="/campaigns" role="search" className="flex items-center gap-2">
      <label htmlFor="campaign-search" className="sr-only">
        {t('campaigns.searchLabel')}
      </label>
      <input
        id="campaign-search"
        type="search"
        name="q"
        defaultValue={q ?? ''}
        placeholder={t('campaigns.searchPlaceholder')}
        className="field h-9 w-full text-sm sm:w-64"
      />
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" className="btn btn-secondary h-9 px-3 text-sm">
        {t('campaigns.searchButton')}
      </button>
      {q && clearHref && (
        <Link href={clearHref} className="link text-sm whitespace-nowrap">
          {t('campaigns.clear')}
        </Link>
      )}
    </Form>
  );
}
