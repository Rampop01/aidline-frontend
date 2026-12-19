'use client';

import Link from 'next/link';

export default function EmbedCampaignError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-paper p-4 font-sans text-ink antialiased">
      <div
        role="alert"
        className="mx-auto max-w-sm rounded-[2px] border border-ink bg-paper-raised p-5"
      >
        <p className="font-bold">This campaign widget could not load</p>
        <p className="mt-2 text-ink-muted">
          We could not load the campaign right now. Your funds are not affected.
        </p>
        {error.digest && (
          <p className="mt-2 text-xs text-ink-muted">
            Reference: <code className="figure text-ink">{error.digest}</code>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="btn btn-primary">
            Try again
          </button>
          <Link href="/" target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            Open Aidline
          </Link>
        </div>
      </div>
    </div>
  );
}
