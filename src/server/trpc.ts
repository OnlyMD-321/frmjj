import { initTRPC, TRPCError } from "@trpc/server";
import type { NextRequest } from "next/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { prisma } from "@/lib/db";
import { authenticateRequest, type JWTPayload } from "@/lib/auth";
import { can, type Permission } from "@/lib/rbac";
import { refreshSessionUser } from "@/lib/session";

interface CreateContextOptions {
  req?: NextRequest;
  /** Response headers, so procedures (login/logout) can set the auth cookie. */
  resHeaders?: Headers;
}

export async function createContext({ req, resHeaders }: CreateContextOptions) {
  let user: JWTPayload | null = null;
  if (req) {
    try {
      user = await refreshSessionUser(authenticateRequest(req));
    } catch {
      // unauthenticated — public procedures still run
    }
  }
  return { prisma, user, req, resHeaders };
}

export type Context = Awaited<ReturnType<typeof createContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zod: error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

/** Requires any authenticated user. */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/** Requires a specific capability (see src/lib/rbac.ts). */
export function permissionProcedure(permission: Permission) {
  return protectedProcedure.use(({ ctx, next }) => {
    if (!can(ctx.user.role, permission)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Missing permission: ${permission}`,
      });
    }
    return next();
  });
}
