import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError } from "@/lib/auth";
import { requireSessionUser } from "@/lib/session";
import { detectImageType, saveAthletePhoto } from "@/lib/uploads";
import { canAccessClub, can } from "@/lib/rbac";

// Node runtime: filesystem (local storage) / Buffer handling.
export const runtime = "nodejs";

// 4 MB: Vercel refuses request bodies above 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * POST /api/uploads/athlete-photo  (multipart: file, athleteId)
 * Stores the image (Vercel Blob in production, a server folder locally — see
 * src/lib/uploads.ts) and sets athlete.photoUrl.
 */
export async function POST(req: NextRequest) {
  let user;
  try {
    user = await requireSessionUser(req);
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
  if (!can(user.role, "athlete:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get("file");
  const athleteId = form.get("athleteId");
  if (!(file instanceof File) || typeof athleteId !== "string") {
    return NextResponse.json({ error: "file and athleteId are required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Max 4 MB" }, { status: 413 });

  const athlete = await prisma.athlete.findUnique({ where: { id: athleteId } });
  if (!athlete) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });
  if (!canAccessClub(user, athlete.clubId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Check the actual bytes, not the type the browser declared.
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = detectImageType(buf);
  if (!ext) return NextResponse.json({ error: "Only JPG, PNG or WebP" }, { status: 415 });

  const url = await saveAthletePhoto(athlete.id, buf, ext);
  await prisma.athlete.update({ where: { id: athlete.id }, data: { photoUrl: url } });

  return NextResponse.json({ url });
}
