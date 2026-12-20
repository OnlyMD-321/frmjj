import { defineRouting } from "next-intl/routing";

/**
 * Supported locales. `ar` is rendered RTL (see `localeDirection`).
 * French is the default — it matches the federation's primary working language.
 */
export const locales = ["fr", "ar", "en"] as const;
export type AppLocale = (typeof locales)[number];

export const defaultLocale: AppLocale = "fr";

export const localeDirection: Record<AppLocale, "ltr" | "rtl"> = {
  fr: "ltr",
  ar: "rtl",
  en: "ltr",
};

export const localeLabels: Record<AppLocale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export const routing = defineRouting({
  locales,
  defaultLocale,
  // Always prefix the locale (/fr, /ar, /en) for clean SEO + canonical URLs.
  localePrefix: "always",
});
