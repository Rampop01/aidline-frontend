import type { Metadata } from 'next';
import Link from 'next/link';

import { CampaignCard } from '@/components/campaign/CampaignCard';
import { CampaignSearchForm } from '@/components/campaigns/CampaignSearchForm';
import { T, TPlural } from '@/components/i18n/T';
import { Container } from '@/components/ui/Container';
import { Notice } from '@/components/ui/Notice';
import type { MessageKey } from '@/i18n';
import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';
import {
  api,
  type Campaign,
  type CampaignKind,
  type CampaignSort,
  type CampaignStatus,
} from '@/lib/api';
import { formatCategory } from '@/lib/format';
import { safe } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    ...pageMetadata(locale, 'meta.campaigns.title', {
      descriptionKey: 'meta.campaigns.description',
    }),
    // Filtered views (?kind=…, ?category=…, ?sort=…) canonicalise to the list itself.
    alternates: { canonical: '/campaigns' },
  };
}

const KINDS: { value?: CampaignKind; labelKey: MessageKey }[] = [
  { labelKey: 'campaigns.kind.all' },
  { value: 'emergency', labelKey: 'campaigns.kind.emergency' },
  { value: 'climate', labelKey: 'campaigns.kind.climate' },
];

const STATUSES: { value?: CampaignStatus; labelKey: MessageKey }[] = [
  { value: 'active', labelKey: 'status.active' },
  { value: 'completed', labelKey: 'status.completed' },
  { value: 'expired', labelKey: 'status.expired' },
  { value: 'cancelled', labelKey: 'status.cancelled' },
];

const SORTS: { value: CampaignSort; labelKey: MessageKey }[] = [
  { value: 'newest', labelKey: 'campaigns.sort.newest' },
  { value: 'ending_soon', labelKey: 'campaigns.sort.endingSoon' },
  { value: 'most_funded', labelKey: 'campaigns.sort.mostFunded' },
];

const PAGE_SIZE = 12;

export default async function CampaignsPage(props: PageProps<'/campaigns'>) {
  const sp = await props.searchParams;
  const kind = KINDS.find((k) => k.value === sp.kind)?.value;
  const status = STATUSES.find((s) => s.value === sp.status)?.value ?? 'active';
  const sort = SORTS.find((s) => s.value === sp.sort)?.value;
  const category =
    typeof sp.category === 'string' && sp.category.trim() !== '' ? sp.category.trim() : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = typeof sp.q === 'string' && sp.q.trim() !== '' ? sp.q.trim() : undefined;

  const [result, categoriesResult] = await Promise.all([
    safe(() =>
      api.campaigns({
        kind,
        status,
        q,
        sort,
        category,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    ),
    safe(api.categories),
  ]);

  let items: Campaign[] = result?.items ?? [];
  let total = result?.total ?? 0;
  const categoryOptions = categoriesResult?.items ?? [];

  // Until aidline-backend#85 supports category on /campaigns, filter the returned page.
  if (category && result) {
    const filtered = items.filter((c) => c.metadata?.category === category);
    if (filtered.length !== items.length) {
      items = filtered;
      total = filtered.length;
    }
  }

  const href = (next: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { kind, status, q, sort, category, ...next };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `/campaigns?${params.toString()}`;
  };

  const activeSort = sort ?? 'newest';
  const searchHidden: Record<string, string> = {};
  if (kind) searchHidden.kind = kind;
  if (status !== 'active') searchHidden.status = status;
  if (sort) searchHidden.sort = sort;
  if (category) searchHidden.category = category;
  const clearSearchHref = q ? href({ q: undefined, page: undefined }) : undefined;

  return (
    <Container className="pt-12">
      <p className="kicker">
        <T k="nav.campaigns" />
      </p>
      <h1 className="mt-3 text-[2.75rem]">
        <T k="campaigns.title" />
      </h1>

      <div className="mt-10 flex flex-col gap-4 border-y border-rule py-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-6">
            <nav
              aria-labelledby="campaign-type-label"
              className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem]"
            >
              <span id="campaign-type-label" className="sr-only">
                <T k="campaigns.typeLabel" />
              </span>
              {KINDS.map((k) => (
                <Link
                  key={k.labelKey}
                  href={href({ kind: k.value, page: undefined })}
                  aria-current={kind === k.value ? 'page' : undefined}
                  className={
                    kind === k.value
                      ? 'text-ink underline decoration-ink underline-offset-[6px]'
                      : 'text-ink-soft hover:text-ink'
                  }
                >
                  <T k={k.labelKey} />
                </Link>
              ))}
            </nav>
            <nav aria-labelledby="campaign-status-label" className="flex flex-wrap gap-2 text-sm">
              <span id="campaign-status-label" className="sr-only">
                <T k="campaigns.statusLabel" />
              </span>
              {STATUSES.map((s) => (
                <Link
                  key={s.value}
                  href={href({ status: s.value, page: undefined })}
                  aria-current={status === s.value ? 'page' : undefined}
                  className={`border px-3 py-1 ${status === s.value ? 'border-ink text-ink' : 'border-rule text-ink-soft hover:border-ink'}`}
                >
                  <T k={s.labelKey} />
                </Link>
              ))}
            </nav>
          </div>

          <CampaignSearchForm q={q} hidden={searchHidden} clearHref={clearSearchHref} />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <nav
            aria-labelledby="campaign-sort-label"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <span id="campaign-sort-label" className="kicker">
              <T k="campaigns.sortLabel" />
            </span>
            <span className="sr-only">
              <T k="campaigns.sortNavLabel" />
            </span>
            {SORTS.map((s) => (
              <Link
                key={s.value}
                href={href({ sort: s.value, page: undefined })}
                aria-current={activeSort === s.value ? 'page' : undefined}
                className={`border px-3 py-1 ${activeSort === s.value ? 'border-ink text-ink' : 'border-rule text-ink-soft hover:border-ink'}`}
              >
                <T k={s.labelKey} />
              </Link>
            ))}
          </nav>

          {categoryOptions.length > 0 && (
            <nav
              aria-labelledby="campaign-category-label"
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <span id="campaign-category-label" className="kicker">
                <T k="campaigns.categoryLabel" />
              </span>
              <span className="sr-only">
                <T k="campaigns.categoryNavLabel" />
              </span>
              <Link
                href={href({ category: undefined, page: undefined })}
                aria-current={!category ? 'page' : undefined}
                className={`border px-3 py-1 ${!category ? 'border-ink text-ink' : 'border-rule text-ink-soft hover:border-ink'}`}
              >
                <T k="campaigns.categoryAll" />
              </Link>
              {categoryOptions.map((c) => (
                <Link
                  key={c}
                  href={href({ category: c, page: undefined })}
                  aria-current={category === c ? 'page' : undefined}
                  className={`border px-3 py-1 ${category === c ? 'border-ink text-ink' : 'border-rule text-ink-soft hover:border-ink'}`}
                >
                  {formatCategory(c)}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </div>

      {!result ? (
        <div className="mt-10">
          <Notice title={<T k="campaigns.loadErrorTitle" />} tone="danger">
            <T k="campaigns.loadErrorBody" />
          </Notice>
        </div>
      ) : items.length === 0 ? (
        <p className="mt-12 text-ink-muted">
          {q ? <T k="campaigns.emptySearch" vars={{ q }} /> : <T k="campaigns.emptyFiltered" />}{' '}
          <Link
            href={
              q || category
                ? href({ q: undefined, category: undefined, page: undefined })
                : '/start'
            }
            className="link"
          >
            {q ? (
              <T k="campaigns.clearSearch" />
            ) : category ? (
              <T k="campaigns.clearFilter" />
            ) : (
              <T k="campaigns.startOne" />
            )}
          </Link>
          .
        </p>
      ) : (
        <>
          <p className="figure mt-6 text-sm text-ink-muted">
            <TPlural base="campaigns.count" count={total} />
          </p>
          <div className="mt-6 grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
          {total > PAGE_SIZE && (
            <nav
              aria-labelledby="campaign-pagination-label"
              className="mt-14 flex items-center justify-between border-t border-rule pt-5 text-[0.9375rem]"
            >
              <span id="campaign-pagination-label" className="sr-only">
                <T k="campaigns.paginationLabel" />
              </span>
              {page > 1 ? (
                <Link className="link" href={href({ page: String(page - 1) })}>
                  <T k="campaigns.newer" />
                </Link>
              ) : (
                <span />
              )}
              {/* #137: Show page number and total */}
              <span className="text-ink-muted">
                <T k="campaigns.pageOf" vars={{ page, total: Math.ceil(total / PAGE_SIZE) }} />
              </span>
              {page * PAGE_SIZE < total ? (
                <Link className="link" href={href({ page: String(page + 1) })}>
                  <T k="campaigns.older" />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </Container>
  );
}
