"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/navigation";
import { LOGOS } from "@/config/logos";
import { FEDERATION } from "@/config/federation";
import { trpc } from "@/lib/trpc-client";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = trpc.auth.login.useMutation({
    onSuccess: ({ user }) => {
      // The server already set the HttpOnly session cookie on this response.
      toast.success(`Welcome, ${user.name}`);
      router.push(
        user.role === "CLUB_ADMIN"
          ? "/club"
          : user.role === "LEAGUE_ADMIN"
            ? "/league"
            : "/admin",
      );
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <main className="grid min-h-screen md:grid-cols-2">
      {/* Identity panel */}
      <Link
        href="/"
        className="relative hidden overflow-hidden bg-frmjj-greenink md:flex md:flex-col md:items-center md:justify-center"
      >
        <div
          className="zellige-bg absolute inset-0 opacity-[0.18]"
          aria-hidden
        />
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(201,162,74,0.2),transparent_60%)]"
          aria-hidden
        />
        <Image
          src={LOGOS.federation.main}
          alt="FRMJJ"
          width={200}
          height={200}
          className="relative"
          priority
        />
        <p className="relative mt-8 font-display text-xl text-white">
          {FEDERATION.nameFr}
        </p>
        <p
          className="font-kufi relative mt-2 text-lg text-frmjj-gold"
          lang="ar"
        >
          {FEDERATION.nameAr}
        </p>
      </Link>

      <div className="flex flex-col justify-center px-6 py-12">
        <div className="mx-auto w-full max-w-sm">
          <Image
            src={LOGOS.federation.main}
            alt="FRMJJ"
            width={64}
            height={64}
            className="mb-6 md:hidden"
          />
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-frmjj-red">
            {FEDERATION.acronym}
          </p>
          <h1 className="mt-2 text-3xl text-ink">{t("signIn")}</h1>
          <div className="mb-8 mt-4 h-px w-16 bg-frmjj-gold" aria-hidden />
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate({ email, password });
            }}
          >
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("email")}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded border border-[#e8e4dc] bg-white px-3 py-2.5 outline-none transition focus:border-frmjj-gold focus:ring-2 focus:ring-frmjj-gold/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("password")}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-[#e8e4dc] bg-white px-3 py-2.5 outline-none transition focus:border-frmjj-gold focus:ring-2 focus:ring-frmjj-gold/20"
              />
            </div>
            <button
              type="submit"
              disabled={login.isPending}
              className="w-full rounded bg-frmjj-red py-2.5 font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {t("signIn")}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
