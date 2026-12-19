import { cookies, headers } from 'next/headers';

import { isLocale, LOCALE_COOKIE, localeFromAcceptLanguage, type Locale } from './index';

/** Reads the visitor's locale from the saved cookie, then Accept-Language, then English. */
export async function getRequestLocale(): Promise<Locale> {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  return localeFromAcceptLanguage((await headers()).get('accept-language'));
}
