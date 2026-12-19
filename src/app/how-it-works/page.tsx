import type { Metadata } from 'next';
import Link from 'next/link';

import { Container } from '@/components/ui/Container';
import { TxLink } from '@/components/ui/TxLink';
import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';
import { api, type AdminInfo } from '@/lib/api';
import { config, explorer } from '@/lib/config';
import { formatFeePercent } from '@/lib/donateAmount';
import { getPlatformFee } from '@/lib/stellar/balance';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return pageMetadata(locale, 'meta.howItWorks.title');
}

const SECTIONS = [
  {
    kicker: 'The problem',
    title: 'Diaspora communities give generously, and mostly in the dark',
    body: [
      'When a flood or drought hits home, people abroad are often the first to give. Money travels through group chats, cousins and informal collections. It arrives, but nobody can show what it paid for, and the local groups doing the work struggle to prove it.',
      'Aidline replaces trust in a middleman with a public record anyone can check, from anywhere. Stellar was built for moving money across borders cheaply, which makes it a natural home for this.',
    ],
  },
  {
    kicker: 'Escrow',
    title: 'Your donation waits in a smart contract',
    body: [
      'Every campaign splits its goal into milestones. Donations go to the Aidline contract on Stellar, not to a person or a bank account. Nobody, including the Aidline team, can move that money outside the rules below.',
    ],
  },
  {
    kicker: 'Verification',
    title: 'An independent verifier confirms each milestone',
    body: [
      'Each campaign names a verifier: an NGO, auditor or community group registered on the platform. When a milestone is done, the verifier publishes evidence (photos, receipts, reports) and signs the release.',
      'Only then does the contract pay that milestone to the beneficiary. The payout and the evidence are linked forever.',
    ],
  },
  {
    kicker: 'Emergency advances',
    title: 'Some campaigns can draw funds before every milestone is signed',
    body: [
      'When a campaign is marked for emergencies, the contract may release an advance before the next milestone is verified. The advance is a small share of what is already in escrow, not extra money. The rest still waits for the verifier. Every advance is listed on the campaign page with its amount and transaction.',
    ],
  },
  {
    kicker: 'Pledges',
    title: 'You can promise support before money has to move',
    body: [
      'A pledge is a public commitment of an amount to a campaign. Nothing is taken from your wallet when you pledge. When the campaign is ready to collect, you complete the donation in the usual way. The campaign page shows the total pledged next to what has actually been given.',
    ],
  },
  {
    kicker: 'Sponsor matching',
    title: 'A sponsor can match what others give',
    body: [
      'Some campaigns name a sponsor who matches donations, usually up to a cap shown on the campaign page. Your gift counts once toward the goal; the match is recorded separately so you can see both numbers. Matching never changes who the verifier is or when funds are released.',
    ],
  },
  {
    kicker: 'Platform fee',
    title: 'Aidline takes a fee on released funds',
    body: [
      'A small fee is taken when a milestone is released, not when you donate. The exact rate is shown on the campaign page before you give and again on the receipt. The fee is how the platform is funded. It is not taken from refunds or from money still in escrow.',
    ],
  },
  {
    kicker: 'Refunds',
    title: 'If a campaign stalls, you take back what was never spent',
    body: [
      'If a campaign is cancelled, or reaches its deadline before every milestone is verified, donors can reclaim their share of the funds still in escrow. Money that was already released for verified work stays with the work.',
    ],
  },
  {
    kicker: 'Limits',
    title: 'What Aidline does not do',
    body: [
      'A verifier can be wrong or dishonest. Aidline makes their decisions public and attributable, but it cannot make them infallible. Read who verifies a campaign before you give.',
      `Aidline currently runs on Stellar ${config.network}. The contracts have not been audited. Please do not send real funds.`,
    ],
  },
];

export default async function HowItWorksPage() {
  let admin: AdminInfo | null = null;
  try {
    admin = await api.admin();
  } catch {
    admin = null;
  }
  const adminChanges = admin?.history ?? admin?.changes ?? [];
  const feeBps = await getPlatformFee().catch(() => null);

  return (
    <Container className="pt-12">
      <p className="kicker">How it works</p>
      <h1 className="mt-3 max-w-3xl text-[2.75rem] sm:text-[3.25rem]">
        Escrow, verification, release. Nothing moves on trust alone.
      </h1>

      <div className="mt-14 space-y-14">
        {SECTIONS.map((s, i) => (
          <section key={s.title} className="grid gap-4 border-t border-rule pt-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="figure text-sm text-ink-muted">{String(i + 1).padStart(2, '0')}</p>
              <p className="kicker mt-2">{s.kicker}</p>
            </div>
            <div className="md:col-span-7">
              <h2 className="text-[1.75rem]">{s.title}</h2>
              <div className="mt-4 space-y-4 text-[1.0625rem]">
                {s.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {s.kicker === 'Platform fee' && feeBps !== null && feeBps > 0 && (
                  <p>
                    The current platform fee is {formatFeePercent(feeBps)}% of each released
                    milestone.
                  </p>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-14 grid gap-4 border-t border-rule pt-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="figure text-sm text-ink-muted">
            {String(SECTIONS.length + 1).padStart(2, '0')}
          </p>
          <p className="kicker mt-2">Contract control</p>
        </div>
        <div className="md:col-span-7">
          <h2 className="text-[1.75rem]">Who controls the contract</h2>
          <div className="mt-4 space-y-4 text-[1.0625rem]">
            <p>
              Admins can change platform settings. Their identities and every change are on the
              public record below.
            </p>
            {admin ? (
              <>
                <div>
                  <p className="kicker">Current admins</p>
                  <ul className="mt-2 space-y-1">
                    {(admin.admins ?? []).map((address) => (
                      <li key={address} className="figure text-[0.9375rem]">
                        {address}
                      </li>
                    ))}
                    {(admin.admins ?? []).length === 0 && (
                      <li className="text-ink-muted">No admins recorded.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <p className="kicker">Change history</p>
                  <ul className="mt-2 space-y-2">
                    {adminChanges.map((c, i) => (
                      <li key={`${c.address}-${c.txHash ?? i}`} className="text-[0.9375rem]">
                        <span className="figure">{c.address}</span>
                        {c.at && <span className="text-ink-muted"> · {c.at}</span>}
                        {c.txHash && (
                          <>
                            {' · '}
                            <TxLink hash={c.txHash} />
                          </>
                        )}
                      </li>
                    ))}
                    {adminChanges.length === 0 && (
                      <li className="text-ink-muted">No changes recorded.</li>
                    )}
                  </ul>
                </div>
              </>
            ) : (
              <p className="text-ink-muted">Admin information is unavailable right now.</p>
            )}
          </div>
        </div>
      </section>

      <div className="mt-16 flex flex-wrap gap-3 border-t-2 border-ink pt-8">
        <Link href="/campaigns" className="btn btn-primary">
          Browse campaigns
        </Link>
        <a
          href="https://github.com/aidline-org/aidline-frontend/blob/main/docs/WALLETS.md"
          className="btn btn-secondary"
          target="_blank"
          rel="noreferrer"
        >
          Wallet troubleshooting
        </a>
        {config.contractId && (
          <a
            href={explorer.contract(config.contractId)}
            className="btn btn-secondary"
            target="_blank"
            rel="noreferrer"
          >
            Read the contract on chain
          </a>
        )}
      </div>
    </Container>
  );
}
