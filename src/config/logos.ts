// Central logo & brand configuration. All assets are served statically from
// /public/logos. Federation logos were imported into /public/logos/federation;
// per-league logos go under /public/logos/leagues/<slug>.png.

export const LOGOS = {
  federation: {
    main: "/logos/federation/federation-main.png",
    /** North African Ju-Jitsu Union */
    unajj: "/logos/federation/unajj-logo.png",
    /** African Ju-Jitsu Union */
    jjau: "/logos/federation/jjau-logo.png",
    /** Ju-Jitsu International Federation */
    jjif: "/logos/federation/jjif-logo.png",
  },
} as const;

/** Resolve a league logo path by slug, with a graceful fallback. */
export function leagueLogo(slug: string | null | undefined): string {
  if (!slug) return LOGOS.federation.main;
  return `/logos/leagues/${slug}.png`;
}

// Moroccan national palette (flag red + green, with ceremonial gold).
export const BRAND = {
  red: "#c1272d",
  green: "#006233",
  gold: "#d4af37",
} as const;
