import { readFile } from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError } from "@/lib/auth";
import { requireSessionUser } from "@/lib/session";
import { storedPhotoDataUrl } from "@/lib/uploads";
import { canAccessClub } from "@/lib/rbac";
import { qrDataUrl, verificationUrl } from "@/lib/qr";
import { renderIdCardPdf } from "@/lib/id-card-pdf";

// PDF generation needs the Node runtime (fs + @react-pdf).
export const runtime = "nodejs";

let cachedLogo: string | null | undefined;
async function federationLogoDataUrl(): Promise<string | null> {
  if (cachedLogo !== undefined) return cachedLogo;
  try {
    const file = path.join(process.cwd(), "public", "logos", "federation", "federation-main.png");
    const buf = await readFile(file);
    cachedLogo = `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    cachedLogo = null;
  }
  return cachedLogo;
}

/** GET /api/id-cards/:id — stream the athlete's digital ID card as a PDF. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try {
    user = await requireSessionUser(req);
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const { id } = await params;
  const card = await prisma.idCard.findUnique({
    where: { id },
    include: { athlete: { include: { club: true } } },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canAccessClub(user, card.athlete.clubId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [qr, logo, photo] = await Promise.all([
    qrDataUrl(verificationUrl(card.qrToken)),
    federationLogoDataUrl(),
    storedPhotoDataUrl(card.athlete.photoUrl),
  ]);

  const pdf = await renderIdCardPdf({
    cardNo: card.cardNo,
    fullName: `${card.athlete.firstName} ${card.athlete.lastName}`,
    belt: card.belt,
    gradingSystem: card.athlete.gradingSystem,
    clubName: card.clubName,
    expiresAt: card.expiresAt,
    photoDataUrl: photo,
    qrDataUrl: qr,
    federationLogoDataUrl: logo,
  });

  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="frmjj-${card.cardNo}.pdf"`,
    },
  });
}
