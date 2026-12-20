import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicShell } from "@/components/public-shell";
import { prisma } from "@/lib/db";

export const revalidate = 60;

export default async function LeaguesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("leagues");
  const leagues = await prisma.league.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: { _count: { select: { clubs: true } } },
  });

  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="text-3xl font-bold text-frmjj-green">{t("title")}</h1>
        <p className="mb-8 mt-1 text-neutral-500">{t("subtitle")}</p>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {leagues.map((l) => (
            <Link
              key={l.id}
              href={`/leagues/${l.slug}`}
              className="flex items-center gap-4 rounded-lg border p-5 transition hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-frmjj-green/10 font-bold text-frmjj-green">
                {l.name.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h2 className="font-semibold">{l.name}</h2>
                <p className="text-sm text-neutral-500">
                  {l._count.clubs} {t("clubs")}
                </p>
              </div>
            </Link>
          ))}
          {leagues.length === 0 && <p className="text-neutral-500">—</p>}
        </div>
      </div>
    </PublicShell>
  );
}
