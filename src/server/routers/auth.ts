import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "../trpc";
import { generateToken, verifyPassword } from "@/lib/auth";
import { sessionCookie, clearedSessionCookie } from "@/lib/session";

/** Brute-force protection (stored in the database, so it holds on serverless). */
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const LOCKED_MESSAGE = `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`;
/** bcrypt hash of a random string, compared against when the email is unknown. */
const DUMMY_HASH = "$2b$12$P6h6Lbhy/slkh4xB3ozjaOKzZ6FhXQTU4Fz7uroKhpILsM/Vf6DJO";

export const authRouter = router({
  /** Verifies credentials and sets the session as an HttpOnly cookie. The
   *  token is never returned to page JavaScript. */
  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUnique({
        where: { email: input.email.toLowerCase() },
      });
      if (!user || !user.isActive || !user.passwordHash) {
        // Same bcrypt cost as a real check, so response time does not reveal
        // whether the email exists.
        await verifyPassword(input.password, DUMMY_HASH);
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" });
      }
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: LOCKED_MESSAGE });
      }
      const ok = await verifyPassword(input.password, user.passwordHash);
      if (!ok) {
        // Atomic increment; the 5th consecutive failure locks the account.
        const { failedLoginCount } = await ctx.prisma.user.update({
          where: { id: user.id },
          data: { failedLoginCount: { increment: 1 } },
          select: { failedLoginCount: true },
        });
        if (failedLoginCount >= MAX_FAILED_LOGINS) {
          await ctx.prisma.user.update({
            where: { id: user.id },
            data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
          });
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: LOCKED_MESSAGE });
        }
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" });
      }
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
      });
      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        leagueId: user.leagueId,
        clubId: user.clubId,
      });
      ctx.resHeaders?.append("Set-Cookie", sessionCookie(token));
      return {
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      };
    }),

  /** Clears the HttpOnly session cookie (page JS cannot delete it itself). */
  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.resHeaders?.append("Set-Cookie", clearedSessionCookie());
    return { ok: true };
  }),

  me: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findUnique({
      where: { id: ctx.user.userId },
      select: { id: true, name: true, email: true, role: true, leagueId: true, clubId: true },
    });
  }),
});
