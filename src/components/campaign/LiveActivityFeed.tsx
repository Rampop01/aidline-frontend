'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';

import { T } from '@/components/i18n/T';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { MessageKey } from '@/i18n';
import type { ActivityEvent, ActivityEventType } from '@/lib/api';
import { formatAmount, formatRelativeTime } from '@/lib/format';
import { useActivityStream, type StreamMessage } from '@/lib/useActivityStream';

const MAX_EVENTS = 5;
const ACTIVITY_MESSAGE: Record<ActivityEventType, MessageKey> = {
  donation: 'activity.donation',
  release: 'activity.release',
  refund: 'activity.refund',
};

function readActivity(message: StreamMessage): ActivityEvent | null {
  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(message.data);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    payload = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  const rawType = String(payload.type ?? payload.eventType ?? message.event).toLowerCase();
  const type = (['donation', 'release', 'refund'] as const).find((candidate) =>
    rawType.includes(candidate),
  );
  const campaignId = payload.campaignId ?? payload.campaign_id;
  if (!type || (typeof campaignId !== 'string' && typeof campaignId !== 'number')) return null;

  const createdAt = payload.createdAt ?? payload.created_at ?? payload.timestamp;
  return {
    id: message.id || String(payload.id ?? `${type}-${campaignId}-${createdAt ?? message.data}`),
    type,
    campaignId: String(campaignId),
    campaignTitle:
      typeof (payload.campaignTitle ?? payload.campaign_title) === 'string'
        ? String(payload.campaignTitle ?? payload.campaign_title)
        : null,
    amount:
      typeof payload.amount === 'string' || typeof payload.amount === 'number'
        ? String(payload.amount)
        : null,
    createdAt: typeof createdAt === 'string' ? createdAt : new Date().toISOString(),
  };
}

export function LiveActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const addEvent = useCallback((message: StreamMessage) => {
    const activity = readActivity(message);
    if (!activity) return;
    setEvents((current) =>
      [activity, ...current.filter((event) => event.id !== activity.id)]
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, MAX_EVENTS),
    );
  }, []);
  const { locale } = useI18n();

  useActivityStream(addEvent);

  return (
    <section aria-labelledby="live-activity-title">
      <div className="border-b border-rule pb-4">
        <p className="kicker">
          <T k="activity.kicker" />
        </p>
        <h2 id="live-activity-title" className="mt-2 text-[1.75rem]">
          <T k="activity.title" />
        </h2>
      </div>
      <div aria-live="polite" aria-relevant="additions text" aria-atomic="false" className="mt-4">
        {events.length === 0 ? (
          <p className="text-ink-muted">
            <T k="activity.waiting" />
          </p>
        ) : (
          <ol className="border-t border-rule">
            {events.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-b border-rule py-3"
              >
                <p>
                  <ActivityLabel type={event.type} />
                  {' — '}
                  <Link className="link" href={`/campaigns/${event.campaignId}`}>
                    {event.campaignTitle ?? (
                      <T k="campaign.fallbackTitle" vars={{ id: event.campaignId }} />
                    )}
                  </Link>
                  {event.amount && (
                    <span className="figure text-ink-muted"> · {formatAmount(event.amount)}</span>
                  )}
                </p>
                <time
                  className="figure text-xs text-ink-muted"
                  dateTime={event.createdAt}
                  title={new Date(event.createdAt).toLocaleString(locale)}
                >
                  {formatRelativeTime(event.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function ActivityLabel({ type }: { type: ActivityEventType }) {
  return <T k={ACTIVITY_MESSAGE[type]} />;
}
