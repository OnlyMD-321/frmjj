import type { AppLocale } from "@/i18n/routing";

type Loc = Uppercase<AppLocale>;

/** Pick the row matching `locale`, falling back to the first available. */
export function pickTranslation<T extends { locale: string }>(
  rows: T[],
  locale: string,
): T | undefined {
  const loc = locale.toUpperCase() as Loc;
  return rows.find((r) => r.locale === loc) ?? rows[0];
}
