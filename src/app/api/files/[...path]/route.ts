import { readFile } from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { resolveUploadPath, MIME_BY_EXT } from "@/lib/uploads";

// Needs the Node runtime for the filesystem.
export const runtime = "nodejs";

/**
 * GET /api/files/<folder>/<file> — serves uploads from the server storage
 * folder (see src/lib/uploads.ts). Public, like the photos shown on the
 * public card-verification page. Only image types are served.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;
  const file = resolveUploadPath(segments);
  const mime = file ? MIME_BY_EXT[path.extname(file).toLowerCase()] : undefined;
  if (!file || !mime) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const buf = await readFile(file);
    return new NextResponse(buf as unknown as BodyInit, {
      headers: {
        "Content-Type": mime,
        "X-Content-Type-Options": "nosniff",
        // File names are unique per upload (timestamped), so they never change.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
