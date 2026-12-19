import type { Metadata } from 'next';

import { AdminVerifierTools } from '@/components/admin/AdminVerifierTools';
import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';

// The admin tools need the wallet, so they live in a client component; this
// server page exists so the route can export metadata.
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return { ...pageMetadata(locale, 'meta.adminVerifiers.title'), robots: { index: false } };
}

export default function AdminVerifiersPage() {
  return <AdminVerifierTools />;
}
