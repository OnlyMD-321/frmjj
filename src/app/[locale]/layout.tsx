import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Inter, Amiri, Cairo } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Toaster } from "sonner";
import { routing, localeDirection, type AppLocale } from "@/i18n/routing";
import { TRPCProvider } from "@/lib/trpc-client";
import "../globals.css";

// Body sans, Amiri display serif (Latin + Arabic) for headings, Cairo for Arabic body.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const amiri = Amiri({ subsets: ["latin", "arabic"], weight: ["400", "700"], variable: "--font-amiri", display: "swap" });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "FRMJJ — Fédération Royale Marocaine de Ju-Jitsu",
    template: "%s · FRMJJ",
  },
  description:
    "Plateforme officielle de la Fédération Royale Marocaine de Ju-Jitsu : ligues, clubs, athlètes, grades et compétitions.",
  icons: { icon: "/logos/federation/federation-main.png" },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Enable static rendering for this locale.
  setRequestLocale(locale);
  const dir = localeDirection[locale as AppLocale];

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${inter.variable} ${amiri.variable} ${cairo.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <NextIntlClientProvider>
          <TRPCProvider>{children}</TRPCProvider>
          <Toaster richColors position={dir === "rtl" ? "top-left" : "top-right"} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
