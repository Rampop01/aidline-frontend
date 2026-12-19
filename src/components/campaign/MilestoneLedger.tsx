'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { INTL_TAG } from '@/i18n';
import type { CampaignDetail } from '@/lib/api';
import { formatAmount, formatDate } from '@/lib/format';
import { TxLink } from '@/components/ui/TxLink';

import { KIND } from './kind';
import { VerificationStamp } from './VerificationStamp';

export function MilestoneLedger({
  campaign,
  verifierName,
}: {
  campaign: CampaignDetail;
  verifierName: string | null;
}) {
  const { locale, t } = useI18n();
  const k = KIND[campaign.kind];
  const nextIndex = campaign.status === 'active' ? campaign.milestonesReleased : -1;
  const cumulative = campaign.milestones.reduce<bigint[]>(
    (acc, m) => [...acc, (acc.at(-1) ?? 0n) + BigInt(m.amount)],
    [],
  );

  const escrowAmount =
    BigInt(campaign.raised) - BigInt(campaign.released) - BigInt(campaign.refunded ?? 0);
  const currentEscrow = escrowAmount > 0n ? escrowAmount : 0n;

  // Escrow pays unreleased milestones in order, so each one is covered while the running total
  // of unreleased amounts up to it fits in the current escrow.
  const escrowCovered = campaign.milestones.reduce<{ needed: bigint; covered: boolean[] }>(
    (acc, m) => {
      if (m.released) return { needed: acc.needed, covered: [...acc.covered, false] };
      const needed = acc.needed + BigInt(m.amount);
      return { needed, covered: [...acc.covered, currentEscrow >= needed] };
    },
    { needed: 0n, covered: [] },
  ).covered;

  const advance =
    campaign.kind === 'emergency' &&
    campaign.emergencyAdvance &&
    BigInt(campaign.emergencyAdvance.amount) > 0n
      ? campaign.emergencyAdvance
      : null;

  return (
    <ol className="relative">
      {advance && (
        <li className="grid grid-cols-[2.5rem_1fr] gap-x-4 pb-10">
          <div className="relative flex flex-col items-center">
            <span
              className="figure z-10 flex h-8 w-8 items-center justify-center border border-ink bg-paper text-[0.8125rem] font-medium text-ink"
              title={t('ledger.advanceTitle')}
            >
              !
            </span>
            <span className="absolute top-8 bottom-[-0.25rem] w-px bg-rule" aria-hidden="true" />
          </div>
          <div className="pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="font-medium text-ink">
                {t('ledger.advanceTitle')}
                <span className="kicker ml-3 text-ink-muted">{t('ledger.advanceNotVerified')}</span>
              </p>
              <p className="figure text-ink">{formatAmount(advance.amount)}</p>
            </div>
            <p className="mt-2 max-w-prose text-[0.9375rem] text-ink-soft">
              {t('ledger.advanceBody')}
            </p>
            {(advance.releasedAt || advance.txHash) && (
              <p className="mt-2 text-[0.8125rem] text-ink-muted">
                {advance.releasedAt
                  ? t('ledger.releasedDate', {
                      date: formatDate(advance.releasedAt, INTL_TAG[locale]),
                    })
                  : t('ledger.advanceReleased')}
                {advance.releasedAt && advance.txHash && ' · '}
                {advance.txHash && <TxLink hash={advance.txHash} />}
              </p>
            )}
          </div>
        </li>
      )}
      {campaign.milestones.map((m) => {
        const isNext = m.index === nextIndex;
        const isCovered = escrowCovered[m.index] ?? false;
        const image = m.proof?.files.filter((f) => f.type.startsWith('image/')) ?? [];
        const docs = m.proof?.files.filter((f) => !f.type.startsWith('image/')) ?? [];
        const fee = m.released && m.fee && /^\d+$/.test(m.fee) ? BigInt(m.fee) : 0n;
        return (
          <li key={m.index} className="grid grid-cols-[2.5rem_1fr] gap-x-4 pb-10 last:pb-0">
            <div className="relative flex flex-col items-center">
              <span
                className={`figure z-10 flex h-8 w-8 items-center justify-center border text-[0.8125rem] ${
                  m.released
                    ? `${k.bg} border-transparent text-paper`
                    : isNext
                      ? 'border-ink bg-paper text-ink'
                      : 'border-rule bg-paper text-ink-muted'
                }`}
              >
                {m.index + 1}
              </span>
              <span className="absolute top-8 bottom-[-0.25rem] w-px bg-rule" aria-hidden="true" />
            </div>
            <div className="pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-medium text-ink">
                  {t('ledger.milestone', { number: m.index + 1 })}
                  {isNext && <span className="kicker ml-3 text-ink">{t('ledger.next')}</span>}
                </p>
                <p className="figure text-ink">
                  {formatAmount(m.amount)}
                  <span className="ml-2 text-[0.75rem] text-ink-muted">
                    {t('ledger.cumulative', {
                      amount: formatAmount(cumulative[m.index]!, { symbol: false }),
                    })}
                  </span>
                </p>
              </div>
              {m.dueDate && (
                <p className="mt-1 text-[0.8125rem] text-ink-muted">
                  {t('ledger.due', {
                    date: formatDate(m.dueDate, INTL_TAG[locale]),
                  })}
                </p>
              )}

              {m.released && m.releasedAt ? (
                <div className="mt-3 space-y-3">
                  <VerificationStamp
                    verifier={campaign.verifier}
                    verifierName={verifierName}
                    date={m.releasedAt}
                  />
                  {m.proof ? (
                    <>
                      <p className="max-w-prose">{m.proof.note}</p>
                      {image.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {image.map((f, i) => (
                            <a key={f.url} href={f.url} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={f.thumbnailUrl ?? f.url}
                                alt={t('ledger.proofPhoto', {
                                  n: i + 1,
                                  total: image.length,
                                  milestone: m.index + 1,
                                })}
                                loading="lazy"
                                className="h-24 w-36 border border-rule object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                      {docs.map((f) => (
                        <a
                          key={f.url}
                          href={f.url}
                          className="link block text-[0.875rem]"
                          target="_blank"
                          rel="noreferrer"
                        >
                          {f.name}
                        </a>
                      ))}
                    </>
                  ) : (
                    m.proofUri && (
                      <a
                        href={m.proofUri}
                        className="link text-[0.875rem]"
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('ledger.evidence')}
                      </a>
                    )
                  )}
                  <p className="text-[0.8125rem] text-ink-muted">
                    {t('ledger.releasedDate', {
                      date: formatDate(m.releasedAt, INTL_TAG[locale]),
                    })}
                    {m.txHash && (
                      <>
                        {' · '}
                        <TxLink hash={m.txHash} />
                      </>
                    )}
                  </p>
                  {fee > 0n && (
                    <p className="text-[0.8125rem] text-ink-muted">
                      {t('ledger.platformFee', { amount: formatAmount(m.fee!) })}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-[0.9375rem] text-ink-muted">
                  {campaign.status === 'active'
                    ? isCovered
                      ? t('ledger.covered')
                      : t('ledger.notCovered')
                    : t('ledger.notReleased')}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
