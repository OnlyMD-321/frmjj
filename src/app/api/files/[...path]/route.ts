import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError } from "@/lib/auth";
import { requireSessionUser } from "@/lib/session";
import { canReadClub } from "@/lib/rbac";
import { FILES_URL_PREFIX, readStoredPhoto } from "@/lib/uploads";

// Node runtime: filesystem / Blob SDK.
export const runtime = "nodejs";

/**
 * GET /api/files/<…> — an athlete photo (private Blob store or server folder,
 * see src/lib/uploads.ts). PRIVATE: only a signed-in user who may see that
 * athlete (federation staff, the athlete's league admin, the athlete's club)
 * gets it. The file must be an athlete's CURRENT photo; anything else is 404.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  let user;
  try {
    user = await requireSessionUser(req);
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  const { path: segments } = await params;
  const photoUrl = `${FILES_URL_PREFIX}/${segments.join("/")}`;
  const athlete = await prisma.athlete.findFirst({
    where: { photoUrl },
    select: { club: { select: { id: true, leagueId: true } } },
  });
  // Same answer for "no such photo" and "not yours": nothing to learn by probing.
  if (!athlete || !canReadClub(user, athlete.club)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const photo = await readStoredPhoto(photoUrl);
  if (!photo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new NextResponse(new Uint8Array(photo.buf), {
    headers: {
      "Content-Type": photo.contentType,
      "X-Content-Type-Options": "nosniff",
      // Per-user content: browsers may keep it briefly, shared caches never.
      "Cache-Control": "private, max-age=600",
    },
  });
}
