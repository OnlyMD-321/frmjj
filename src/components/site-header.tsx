import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LOGOS } from "@/config/logos";
import { FEDERATION } from "@/config/federation";
import { LocaleSwitcher } from "./locale-switcher";
import { SiteNavLinks } from "./site-nav-links";

/** Federation-wide top navigation: white, sober, gold hairline for the current page. */
export function SiteHeader() {
  const t = useTranslations("nav");
  const links = [
    ["/disciplines", t("disciplines")],
    ["/leagues", t("leagues")],
    ["/tournaments", t("tournaments")],
    ["/news", t("news")],
    ["/about", t("history")],
    ["/contact", t("contact")],
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-[#e8e4dc] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-3">
          <Image src={LOGOS.federation.main} alt="FRMJJ" width={46} height={46} priority />
          <span className="hidden leading-tight sm:block">
            <span className="block font-display text-[15px] text-ink 2xl:hidden">{FEDERATION.acronym}</span>
            <span className="hidden font-display text-[15px] text-ink 2xl:block">{FEDERATION.nameFr}</span>
            <span className="font-kufi block text-[12px] text-frmjj-green" lang="ar">
              {FEDERATION.nameAr}
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-5 text-sm">
          <SiteNavLinks links={links} />
          <Link
            href="/login"
            className="rounded bg-frmjj-green px-3.5 py-1.5 font-medium text-white transition-colors hover:bg-ink"
          >
            {t("login")}
          </Link>
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
