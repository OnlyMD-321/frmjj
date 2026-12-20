import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Inter, Marcellus, Reem_Kufi, Tajawal } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Toaster } from "sonner";
import { routing, localeDirection, type AppLocale } from "@/i18n/routing";
import { TRPCProvider } from "@/lib/trpc-client";
import "../globals.css";

// Identity (docs/design/identite-fusion.html): Marcellus for Latin titles, Inter for
// Latin text, Reem Kufi for Arabic titles, Tajawal for Arabic text.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", display: "swap" });
const reemKufi = Reem_Kufi({ subsets: ["arabic", "latin"], weight: ["500", "700"], variable: "--font-kufi", display: "swap" });
const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-tajawal", display: "swap" });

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
      className={`${inter.variable} ${marcellus.variable} ${reemKufi.variable} ${tajawal.variable}`}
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
