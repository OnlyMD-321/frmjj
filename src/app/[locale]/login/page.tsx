"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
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
        user.role === "CLUB_ADMIN" ? "/club" : user.role === "LEAGUE_ADMIN" ? "/league" : "/admin",
      );
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="mb-6 text-2xl font-bold text-frmjj-green">{t("signIn")}</h1>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          login.mutate({ email, password });
        }}
      >
        <div>
          <label className="mb-1 block text-sm font-medium">{t("email")}</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("password")}</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={login.isPending}
          className="w-full rounded-md bg-frmjj-red py-2.5 font-medium text-white disabled:opacity-60"
        >
          {t("signIn")}
        </button>
      </form>
    </main>
  );
}
