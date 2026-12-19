import type { Metadata } from 'next';
import Link from 'next/link';

import { T } from '@/components/i18n/T';
import { CreateCampaignForm } from '@/components/forms/CreateCampaignForm';
import { Container } from '@/components/ui/Container';
import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';
import { api, type CampaignKind, type GdacsAlert } from '@/lib/api';
import { safe } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return pageMetadata(locale, 'meta.start.title');
}

export default async function StartPage(props: PageProps<'/start'>) {
  const [searchParams, verifiers, alerts, categories] = await Promise.all([
    props.searchParams,
    safe(api.verifiers),
    safe(api.alerts),
    safe(api.categories),
  ]);
  const initialValues: { kind?: CampaignKind; title?: string; location?: string } = {
    kind:
      searchParams.kind === 'emergency' || searchParams.kind === 'climate'
        ? searchParams.kind
        : undefined,
    title: typeof searchParams.title === 'string' ? searchParams.title : undefined,
    location: typeof searchParams.location === 'string' ? searchParams.location : undefined,
  };

  return (
    <Container className="grid gap-12 pt-12 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <p className="kicker">Start a campaign</p>
        <h1 className="mt-3 text-[2.5rem]">Rally your community abroad behind work back home</h1>
        <div className="mt-6 space-y-4 text-[0.9375rem]">
          <p>
            Split your goal into milestones. Donations wait in escrow, and each milestone is paid to
            your beneficiary wallet once your chosen verifier confirms the work.
          </p>
          <p>
            Choose milestones you can prove: a delivery, a site visit, a receipt. Smaller, earlier
            milestones get money moving sooner.
          </p>
          <p className="text-ink-muted">
            Creating a campaign takes one signature. A small network fee applies.
          </p>
        </div>
        {alerts?.items.length ? (
          <section aria-labelledby="gdacs-alerts-title" className="mt-10">
            <p className="kicker">
              <T k="alerts.kicker" />
            </p>
            <h2 id="gdacs-alerts-title" className="mt-2 text-[1.5rem]">
              <T k="alerts.title" />
            </h2>
            <ul className="mt-5 border-t border-rule">
              {alerts.items.map((alert) => (
                <AlertItem key={alert.id} alert={alert} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <div className="lg:col-span-7 lg:col-start-6">
        <CreateCampaignForm
          verifiers={verifiers?.items ?? []}
          verifiersUnavailable={verifiers === null}
          categories={categories?.items ?? []}
          initialValues={initialValues}
        />
      </div>
    </Container>
  );
}

function AlertItem({ alert }: { alert: GdacsAlert }) {
  const title = `${alert.eventType} in ${alert.country}`;
  const query = new URLSearchParams({
    kind: 'emergency',
    location: alert.country,
    title,
  });

  return (
    <li className="border-b border-rule py-4">
      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.08em]">
        <span>{alert.eventType}</span>
        <span className="text-rule"> / </span>
        <span className="text-ink-muted">{alert.country}</span>
      </p>
      <p className="mt-1 text-sm">
        <T k="alerts.severity" />: {alert.severity}
      </p>
      <Link className="link mt-2 inline-block text-sm" href={`/start?${query.toString()}`}>
        <T k="alerts.start" />
      </Link>
    </li>
  );
}
