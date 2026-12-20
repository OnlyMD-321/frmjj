import type { Prisma, PrismaClient } from "@prisma/client";
import { athleteStatusOf, activeSuspensionWhere, type AthleteStatus } from "@/lib/status";

type Db = PrismaClient | Prisma.TransactionClient;

/** Live status of one athlete for the active season (suspensions applied). */
export async function getAthleteStatus(
  db: Db,
  athleteId: string,
): Promise<{ status: AthleteStatus; seasonName: string | null }> {
  const season = await db.season.findFirst({ where: { isActive: true }, select: { id: true, name: true } });
  const [license, suspensions] = await Promise.all([
    season
      ? db.athleteLicense.findUnique({
          where: { athleteId_seasonId: { athleteId, seasonId: season.id } },
          select: { status: true },
        })
      : null,
    db.athleteSuspension.findMany({
      where: { athleteId, ...activeSuspensionWhere() },
      select: { startDate: true, endDate: true },
    }),
  ]);
  return { status: athleteStatusOf(license, suspensions), seasonName: season?.name ?? null };
}
