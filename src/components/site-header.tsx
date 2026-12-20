import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LOGOS } from "@/config/logos";
import { FEDERATION } from "@/config/federation";
import { LocaleSwitcher } from "./locale-switcher";

/** Federation-wide top navigation with a zellige ribbon accent. */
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
    <header className="sticky top-0 z-40 shadow-sm">
      <div className="border-b border-frmjj-gold/30 bg-cream">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-3">
            <Image src={LOGOS.federation.main} alt="FRMJJ" width={42} height={42} priority />
            <span className="hidden leading-tight sm:block">
              <span className="block font-display text-base font-bold text-frmjj-greenink">
                {FEDERATION.acronym}
              </span>
              <span className="block text-[10px] uppercase tracking-wider text-frmjj-gold">
                Ju-Jitsu · Maroc
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-5 text-sm font-medium text-frmjj-greenink">
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="hidden border-b-2 border-transparent pb-0.5 transition-colors hover:border-frmjj-gold hover:text-frmjj-green md:inline"
              >
                {label}
              </Link>
            ))}
            <Link
              href="/login"
              className="rounded-md bg-frmjj-green px-3.5 py-1.5 text-white shadow-sm transition-colors hover:bg-frmjj-greenink"
            >
              {t("login")}
            </Link>
            <LocaleSwitcher />
          </nav>
        </div>
      </div>
      <div className="zellige-band" aria-hidden />
    </header>
  );
}
