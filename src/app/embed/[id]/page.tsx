import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { pageMetadata } from '@/i18n/metadata';
import { getRequestLocale } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return { ...pageMetadata(locale, 'meta.embed.title'), robots: { index: false, follow: false } };
}

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EmbedShortLinkPage({ params }: Props) {
  const { id } = await params;
  redirect(`/embed/campaigns/${id}`);
}
