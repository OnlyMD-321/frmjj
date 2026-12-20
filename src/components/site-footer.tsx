import Image from "next/image";
import { useTranslations } from "next-intl";
import { Mail, Phone, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LOGOS } from "@/config/logos";
import { FEDERATION, AFFILIATIONS } from "@/config/federation";

/** Federation footer: black with the zellige pattern; the page fades into it. */
export function SiteFooter() {
  const t = useTranslations("nav");
  const tf = useTranslations("footer");
  return (
    <footer className="relative mt-12 bg-frmjj-greenink text-cream/90">
      {/* Fade from the page into the black footer */}
      <div className="fade-to-ink pointer-events-none absolute inset-x-0 -top-24 h-24" aria-hidden />
      <div className="zellige-bg absolute inset-0 opacity-[0.14] [mask-image:linear-gradient(180deg,transparent,#000_60%)]" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <Image src={LOGOS.federation.main} alt="" width={52} height={52} />
            <div>
              <p className="font-display text-lg font-bold text-white">{FEDERATION.acronym}</p>
              <p className="text-xs text-frmjj-gold-soft">{tf("president")}: {FEDERATION.president}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-cream/70">{FEDERATION.nameFr}</p>
          <div className="mt-5 flex gap-3">
            {AFFILIATIONS.map((a) => (
              <Image key={a.key} src={a.logo} alt={a.name} width={34} height={34} className="rounded bg-white/95 p-1" />
            ))}
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <p className="flex items-start gap-2">
            <MapPin size={16} className="mt-0.5 shrink-0 text-frmjj-gold" />
            {FEDERATION.address}
          </p>
          <a className="flex items-center gap-2 hover:text-white" href={`tel:${FEDERATION.phone.replace(/\s/g, "")}`}>
            <Phone size={16} className="text-frmjj-gold" /> {FEDERATION.phone}
          </a>
          <a className="flex items-center gap-2 hover:text-white" href={`mailto:${FEDERATION.email}`}>
            <Mail size={16} className="text-frmjj-gold" /> {FEDERATION.email}
          </a>
        </div>

        <nav className="flex flex-col gap-2 text-sm sm:items-end">
          {[
            ["/about", t("history")],
            ["/disciplines", t("disciplines")],
            ["/leagues", t("leagues")],
            ["/tournaments", t("tournaments")],
            ["/news", t("news")],
            ["/contact", t("contact")],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="text-cream/70 transition-colors hover:text-frmjj-gold">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="relative border-t border-white/10 py-4 text-center text-xs text-cream/50">
        © {new Date().getFullYear()} {FEDERATION.acronym} — {tf("rights")}.
      </div>
    </footer>
  );
}
