'use client';

import { useEffect } from 'react';

import { Container } from '@/components/ui/Container';

export default function CampaignsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.error(error);
    }
  }, [error]);

  return (
    <Container className="pt-20">
      <p className="kicker">Campaigns</p>
      <h1 className="mt-3 text-[2.5rem]">The campaign list could not be loaded</h1>
      <p className="mt-4">
        An unexpected error occurred while loading campaigns. Your funds are not affected. Try again
        to keep the filters you already chose.
      </p>
      {error.digest && (
        <p className="mt-6 text-sm text-ink-muted">
          Reference: <code className="figure text-ink">{error.digest}</code>
        </p>
      )}
      <button type="button" onClick={reset} className="btn btn-primary mt-8">
        Try again
      </button>
    </Container>
  );
}
