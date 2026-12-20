import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { prisma } from "@/lib/db";
import { pickTranslation } from "@/lib/i18n-content";

type Params = { locale: string; slug: string };

async function load(slug: string) {
  return prisma.post.findUnique({
    where: { slug },
    include: { translations: true, league: { select: { name: true } } },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const post = await load(slug);
  if (!post) return {};
  return { title: pickTranslation(post.translations, locale)?.title };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const post = await load(slug);
  if (!post || post.status !== "PUBLISHED") notFound();
  const tr = pickTranslation(post.translations, locale);

  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-12">
        {post.league && (
          <span className="text-sm font-medium text-frmjj-red">{post.league.name}</span>
        )}
        <h1 className="mt-1 text-3xl font-bold text-frmjj-green">{tr?.title}</h1>
        {post.publishedAt && (
          <p className="mt-2 text-sm text-neutral-400">
            {post.publishedAt.toLocaleDateString(
              locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA",
            )}
          </p>
        )}
        {post.coverUrl && (
          <div className="relative mt-6 h-64 w-full overflow-hidden rounded-lg bg-neutral-100">
            <Image src={post.coverUrl} alt="" fill className="object-cover" />
          </div>
        )}
        {/* Body is stored as plain text / markdown; rendered as paragraphs. */}
        <div className="prose mt-6 max-w-none whitespace-pre-line text-neutral-700">
          {tr?.body}
        </div>
      </article>
    </PublicShell>
  );
}
