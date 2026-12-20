import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Wire next-intl's request config (see src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** Sent on every response (clickjacking, MIME sniffing, HTTPS, referrer leaks). */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The ID-card PDF reads the federation logo from disk; ship it inside that
  // serverless function (on Vercel, /public is served by the CDN only).
  outputFileTracingIncludes: {
    "/api/id-cards/[id]": ["./public/logos/federation/federation-main.png"],
  },
  // Federation + league logos live in /public/logos and are served statically
  // from the same origin. Remote avatars/uploads (e.g. Cloudinary) are allowed
  // through the image optimizer here.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      // Athlete photos stored in Vercel Blob (see src/lib/uploads.ts).
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  // Static assets in /public (including /public/logos/federation) are served
  // automatically at the site root. Long-cache the immutable logo directory.
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        source: "/logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
