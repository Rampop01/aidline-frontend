import Link from 'next/link';

import { T } from '@/components/i18n/T';
import { Container } from '@/components/ui/Container';

export default function OfflinePage() {
  return (
    <Container className="pt-20">
      <p className="kicker">
        <T k="offline.kicker" />
      </p>
      <h1 className="mt-3 text-[2.5rem] text-ink">
        <T k="offline.title" />
      </h1>
      <p className="mt-4 max-w-md text-ink-soft">
        <T k="offline.body" />
      </p>
      <Link href="/" className="btn btn-primary mt-8">
        <T k="offline.retry" />
      </Link>
    </Container>
  );
}
