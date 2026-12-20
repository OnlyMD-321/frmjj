import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { prisma } from "@/lib/db";
import type { AppLocale } from "@/i18n/routing";

type Params = { locale: string; slug: string };

async function loadLeague(slug: string, locale: string) {
  const league = await prisma.league.findUnique({
    where: { slug },
    include: {
      translations: true,
      clubs: { where: { isActive: true }, orderBy: { name: "asc" } },
      posts: {
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 6,
        include: { translations: true },
      },
    },
  });
  if (!league) return null;
  const loc = locale.toUpperCase() as Uppercase<AppLocale>;
  const tr =
    league.translations.find((x) => x.locale === loc) ?? league.translations[0] ?? null;
  return { league, tr };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const data = await loadLeague(slug, locale);
  if (!data) return {};
  return { title: data.tr?.displayName ?? data.league.name };
}

export default async function LeaguePortalPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("leagues");
  const data = await loadLeague(slug, locale);
  if (!data) notFound();
  const { league, tr } = data;
  const loc = locale.toUpperCase() as Uppercase<AppLocale>;

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-3xl font-bold text-frmjj-green">
          {tr?.displayName ?? league.name}
        </h1>
        {tr?.description && (
          <p className="mt-3 max-w-2xl text-neutral-600">{tr.description}</p>
        )}

        <div className="mt-10 grid gap-10 md:grid-cols-3">
          <section className="md:col-span-2">
            <h2 className="mb-4 text-xl font-semibold">{t("news")}</h2>
            <ul className="space-y-4">
              {league.posts.map((p) => {
                const pt =
                  p.translations.find((x) => x.locale === loc) ?? p.translations[0];
                return (
                  <li key={p.id} className="rounded-lg border p-4">
                    <h3 className="font-medium">{pt?.title}</h3>
                    {pt?.excerpt && (
                      <p className="mt-1 text-sm text-neutral-500">{pt.excerpt}</p>
                    )}
                  </li>
                );
              })}
              {league.posts.length === 0 && <li className="text-neutral-400">—</li>}
            </ul>
          </section>

          <aside className="space-y-6">
            <div className="rounded-lg border p-4">
              <h2 className="mb-2 font-semibold">{t("contact")}</h2>
              <p className="text-sm text-neutral-600">{league.email}</p>
              <p className="text-sm text-neutral-600">{league.phone}</p>
              <p className="text-sm text-neutral-600">{league.address}</p>
            </div>
            <div className="rounded-lg border p-4">
              <h2 className="mb-2 font-semibold">
                {t("clubs")} ({league.clubs.length})
              </h2>
              <ul className="space-y-1 text-sm text-neutral-600">
                {league.clubs.map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
