import type { Metadata } from 'next';
import Link from 'next/link';

import { VerifierApplicationForm } from '@/components/forms/VerifierApplicationForm';
import { VerifierBondPanel } from '@/components/forms/VerifierBondPanel';
import { T } from '@/components/i18n/T';
import { Container } from '@/components/ui/Container';
import { Notice } from '@/components/ui/Notice';
import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';
import { api } from '@/lib/api';
import { explorer } from '@/lib/config';
import { formatAmount, shortAddress } from '@/lib/format';
import { safe } from '@/lib/safe';
import {
  getBondRequirement,
  getBondWithdrawDelay,
  getVerifierBond,
  type VerifierBond,
} from '@/lib/stellar/balance';
import { safeExternalUrl } from '@/lib/url';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return pageMetadata(locale, 'meta.verifiers.title');
}

function VerifierBondLabel({ bond }: { bond: VerifierBond | null }) {
  if (!bond || bond.amount <= 0n || bond.status === 'Withdrawn') {
    return <T k="verifiersPage.noBond" />;
  }
  const vars = { amount: formatAmount(bond.remaining) };
  if (bond.status === 'Slashed') {
    return bond.remaining > 0n ? (
      <T k="verifiersPage.bondPartlySlashed" vars={vars} />
    ) : (
      <T k="verifiersPage.bondSlashed" />
    );
  }
  if (bond.status === 'PendingWithdrawal') {
    return <T k="verifiersPage.bondWithdrawing" vars={vars} />;
  }
  return <T k="verifiersPage.bond" vars={vars} />;
}

export default async function VerifiersPage() {
  const [verifiers, bondRequirement, bondWithdrawDelay] = await Promise.all([
    safe(api.verifiers),
    safe(getBondRequirement),
    safe(getBondWithdrawDelay),
  ]);
  const bonds = verifiers
    ? await Promise.all(verifiers.items.map((v) => safe(() => getVerifierBond(v.address))))
    : [];
  return (
    <Container className="pt-12">
      <p className="kicker">
        <T k="nav.verifiers" />
      </p>
      <h1 className="mt-3 max-w-3xl text-[2.75rem]">
        <T k="verifiersPage.heading" />
      </h1>
      <p className="mt-5 max-w-2xl text-[1.0625rem]">
        <T k="verifiersPage.intro" />
      </p>
      <p className="mt-3 max-w-2xl text-[0.9375rem] text-ink-soft">
        <T k="verifiersPage.bondIntro" />
      </p>

      <section className="mt-12">
        {!verifiers ? (
          <Notice title={<T k="verifiersPage.loadFailed" />} tone="danger">
            <T k="verifiersPage.apiDown" />
          </Notice>
        ) : verifiers.items.length === 0 ? (
          <p className="border-y border-rule py-8 text-ink-muted">
            <T k="verifiersPage.empty" />{' '}
            <a href="#apply" className="link">
              <T k="verifiersPage.applyBelow" />
            </a>
            .
          </p>
        ) : (
          <ul className="border-t border-rule">
            {verifiers.items.map((v, index) => {
              const website = safeExternalUrl(v.website);
              const bond = bonds[index] ?? null;
              return (
                <li
                  key={v.address}
                  className="grid gap-2 border-b border-rule py-6 md:grid-cols-[1fr_2fr_auto] md:gap-8"
                >
                  <div>
                    <Link
                      href={`/verifiers/${v.address}`}
                      className="font-serif text-xl text-ink hover:underline"
                    >
                      {v.orgName ?? <T k="verifiersPage.unnamed" />}
                    </Link>
                    {v.country && <p className="text-sm text-ink-muted">{v.country}</p>}
                  </div>
                  <p className="text-[0.9375rem]">
                    {v.description ?? <T k="verifiersPage.noProfile" />}
                  </p>
                  <div className="flex flex-col gap-1 text-sm md:items-end">
                    <a
                      href={explorer.account(v.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="link figure"
                    >
                      {shortAddress(v.address, 6)}
                    </a>
                    {website && (
                      <a href={website} target="_blank" rel="noopener noreferrer" className="link">
                        <T k="verifiersPage.website" />
                      </a>
                    )}
                    <p className="figure text-xs text-ink-muted">
                      <VerifierBondLabel bond={bond} />
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        id="bond"
        className="mt-20 grid scroll-mt-24 gap-10 border-t-2 border-ink pt-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <p className="kicker">
            <T k="verifiersPage.bondKicker" />
          </p>
          <h2 className="mt-3 text-[2rem]">
            <T k="verifiersPage.bondTitle" />
          </h2>
          <p className="mt-4 text-[0.9375rem]">
            <T k="verifiersPage.bondBody" />
          </p>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <VerifierBondPanel
            initialRequirement={(bondRequirement ?? 0n).toString()}
            initialWithdrawDelay={bondWithdrawDelay ?? 0}
          />
        </div>
      </section>

      <section
        id="apply"
        className="mt-20 grid scroll-mt-24 gap-10 border-t-2 border-ink pt-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <p className="kicker">
            <T k="verifiersPage.applyKicker" />
          </p>
          <h2 className="mt-3 text-[2rem]">
            <T k="verifiersPage.applyTitle" />
          </h2>
          <p className="mt-4 text-[0.9375rem]">
            <T k="verifiersPage.applyBody" />
          </p>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <VerifierApplicationForm
            registeredAddresses={verifiers ? verifiers.items.map((v) => v.address) : null}
          />
        </div>
      </section>
    </Container>
  );
}
