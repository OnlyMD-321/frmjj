"use client";

import { trpc } from "@/lib/trpc-client";
import { useRouter } from "@/i18n/navigation";

/**
 * Client-side session helper. Resolves the current user via tRPC (the HttpOnly
 * JWT cookie is sent automatically) and exposes a logout that asks the server
 * to clear the cookie.
 */
export function useSession() {
  const { data: user, isLoading } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    staleTime: 60_000,
  });
  return { user, isLoading };
}

export function useLogout() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const logout = trpc.auth.logout.useMutation();
  return async () => {
    try {
      await logout.mutateAsync();
    } finally {
      utils.invalidate();
      router.push("/login");
    }
  };
}
