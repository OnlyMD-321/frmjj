import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, permissionProcedure } from "../trpc";
import { canAccessClub } from "@/lib/rbac";
import { createQrToken, verifyQrToken, qrDataUrl, verificationUrl } from "@/lib/qr";
import { getAthleteStatus } from "../athlete-status";

export const idCardsRouter = router({
  /** Issue a digital ID card snapshotting the athlete's current rank & club. */
  issue: permissionProcedure("athlete:write")
    .input(z.object({ athleteId: z.string(), validMonths: z.number().int().min(1).max(24).default(12) }))
    .mutation(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({
        where: { id: input.athleteId },
        include: { club: true },
      });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canAccessClub(ctx.user, athlete.clubId)) throw new TRPCError({ code: "FORBIDDEN" });
      // Rule (2026-12-20): ID cards are issued only to ACTIVE athletes.
      const { status } = await getAthleteStatus(ctx.prisma, athlete.id);
      if (status !== "ACTIVE") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            status === "SUSPENDED"
              ? "This athlete is suspended — no ID card can be issued"
              : "ID cards are only issued to active athletes (licence approved for this season)",
        });
      }

      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + input.validMonths);
      const cardNo = `FRMJJ-${athlete.id.slice(-6).toUpperCase()}-${expiresAt.getFullYear()}`;
      const qrToken = createQrToken({
        cardNo,
        athleteId: athlete.id,
        exp: Math.floor(expiresAt.getTime() / 1000),
      });

      return ctx.prisma.idCard.create({
        data: {
          athleteId: athlete.id,
          cardNo,
          qrToken,
          belt: athlete.currentBelt,
          clubName: athlete.club.name,
          expiresAt,
        },
      });
    }),

  /** PNG data URL for a card's QR code (for rendering / embedding in the PDF). */
  qrImage: publicProcedure
    .input(z.object({ qrToken: z.string() }))
    .query(({ input }) => qrDataUrl(verificationUrl(input.qrToken)).then((dataUrl) => ({ dataUrl }))),

  /**
   * Public verification used by the /verify/[token] scanner page. Confirms the
   * signed token, then returns the live status from the DB.
   */
  verify: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ ctx, input }) => {
      const payload = verifyQrToken(input.token);
      if (!payload) return { valid: false as const, reason: "INVALID_OR_EXPIRED_TOKEN" };

      const card = await ctx.prisma.idCard.findUnique({
        where: { cardNo: payload.cardNo },
        include: {
          athlete: {
            select: {
              firstName: true,
              lastName: true,
              photoUrl: true,
              currentBelt: true,
              club: { select: { name: true } },
            },
          },
        },
      });
      if (!card || card.revoked || card.expiresAt < new Date()) {
        return { valid: false as const, reason: "CARD_NOT_ACTIVE" };
      }
      // The card alone is not enough: the athlete must be ACTIVE today.
      const { status } = await getAthleteStatus(ctx.prisma, card.athleteId);
      if (status !== "ACTIVE") {
        return { valid: false as const, reason: `ATHLETE_${status}` };
      }
      return {
        valid: true as const,
        cardNo: card.cardNo,
        belt: card.belt,
        athlete: card.athlete,
        expiresAt: card.expiresAt,
      };
    }),
});
