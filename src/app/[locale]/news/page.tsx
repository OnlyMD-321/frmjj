import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicShell } from "@/components/public-shell";
import { prisma } from "@/lib/db";
import { pickTranslation } from "@/lib/i18n-content";

export const revalidate = 60;

export default async function NewsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("news");

  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    include: { translations: true, league: { select: { name: true } } },
  });

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="mb-8 text-3xl font-bold text-frmjj-green">{t("title")}</h1>
        {posts.length === 0 && <p className="text-neutral-400">{t("empty")}</p>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const tr = pickTranslation(p.translations, locale);
            return (
              <Link
                key={p.id}
                href={`/news/${p.slug}`}
                className="overflow-hidden rounded-lg border transition hover:shadow-md"
              >
                <div className="relative h-40 w-full bg-neutral-100">
                  {p.coverUrl && <Image src={p.coverUrl} alt="" fill className="object-cover" />}
                </div>
                <div className="p-4">
                  {p.league && (
                    <span className="text-xs font-medium text-frmjj-red">{p.league.name}</span>
                  )}
                  <h2 className="mt-1 font-medium">{tr?.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{tr?.excerpt}</p>
                  {p.publishedAt && (
                    <p className="mt-2 text-xs text-neutral-400">
                      {t("published")} {p.publishedAt.toLocaleDateString(localeTag(locale))}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </PublicShell>
  );
}

function localeTag(locale: string): string {
  return locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA";
}
