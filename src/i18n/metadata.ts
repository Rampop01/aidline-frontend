import type { Metadata } from 'next';

import { translate, type Locale, type MessageKey, type MessageVars } from './index';

/** Builds page metadata in the visitor's locale, with an optional translated description. */
export function pageMetadata(
  locale: Locale,
  titleKey: MessageKey,
  options: { vars?: MessageVars; descriptionKey?: MessageKey } = {},
): Metadata {
  const metadata: Metadata = { title: translate(locale, titleKey, options.vars) };
  if (options.descriptionKey) {
    metadata.description = translate(locale, options.descriptionKey, options.vars);
  }
  return metadata;
}
