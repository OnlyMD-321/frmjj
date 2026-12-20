import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { get, put } from "@vercel/blob";

/**
 * Storage for user uploads (athlete photos). Photos are PRIVATE: they are
 * never served straight from storage, only through /api/files/[...path],
 * which checks that the signed-in user may see that athlete.
 *
 * - On Vercel (a Blob store is connected: BLOB_READ_WRITE_TOKEN or
 *   BLOB_STORE_ID is set) files go to a PRIVATE Vercel Blob store — Vercel's
 *   own disk is temporary. Stored as photoUrl "/api/files/b/<blob pathname>".
 * - Otherwise (local development, Docker) they go to a server folder outside
 *   /public, under UPLOAD_DIR (default <project>/storage/uploads). Stored as
 *   photoUrl "/api/files/<folder>/<file>".
 */
export function blobStorageEnabled(): boolean {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/** URL prefix served by src/app/api/files/[...path]/route.ts. */
export const FILES_URL_PREFIX = "/api/files";
/** First path segment marking a photo kept in the private Blob store. */
const BLOB_SEGMENT = "b";

export type ImageExt = "jpg" | "png" | "webp";

const CONTENT_TYPE: Record<ImageExt, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/**
 * Identify an image from its first bytes ("magic numbers") instead of trusting
 * the type the browser declared. Returns null for anything else.
 */
export function detectImageType(buf: Buffer): ImageExt | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Store an athlete photo and return the URL to save in athlete.photoUrl. */
export async function saveAthletePhoto(athleteId: string, buf: Buffer, ext: ImageExt): Promise<string> {
  if (blobStorageEnabled()) {
    const blob = await put(`athletes/${athleteId}.${ext}`, buf, {
      access: "private",
      addRandomSuffix: true, // never overwritten: one object per upload
      contentType: CONTENT_TYPE[ext],
    });
    return `${FILES_URL_PREFIX}/${BLOB_SEGMENT}/${blob.pathname}`;
  }
  const dir = path.join(uploadRoot(), "athletes");
  await mkdir(dir, { recursive: true });
  const filename = `${athleteId}-${Date.now()}.${ext}`;
  await writeFile(path.join(dir, filename), buf);
  return `${FILES_URL_PREFIX}/athletes/${filename}`;
}

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const safeSegments = (segments: string[]) =>
  segments.length > 0 && segments.every((s) => SAFE_SEGMENT.test(s) && !s.includes(".."));

/** Path segments of a stored photo URL ("/api/files/…"), or null if unsafe. */
function segmentsOf(url: string): string[] | null {
  if (!url.startsWith(`${FILES_URL_PREFIX}/`)) return null;
  const segments = url.slice(FILES_URL_PREFIX.length + 1).split("/");
  return safeSegments(segments) ? segments : null;
}

/**
 * Read a stored photo — private Blob or server folder — given its photoUrl.
 * Only our own storage is read, never an arbitrary address. The caller is
 * responsible for checking that the user may see it.
 */
export async function readStoredPhoto(photoUrl: string): Promise<{ buf: Buffer; contentType: string } | null> {
  const segments = segmentsOf(photoUrl);
  if (!segments) return null;
  try {
    let buf: Buffer;
    if (segments[0] === BLOB_SEGMENT) {
      if (segments.length < 2) return null;
      const res = await get(segments.slice(1).join("/"), { access: "private" });
      if (!res || res.statusCode !== 200) return null;
      buf = Buffer.from(await new Response(res.stream).arrayBuffer());
    } else {
      const file = resolveUploadPath(segments);
      if (!file) return null;
      buf = await readFile(file);
    }
    const ext = detectImageType(buf);
    return ext ? { buf, contentType: CONTENT_TYPE[ext] } : null;
  } catch {
    return null;
  }
}

/** A stored photo as a data URL (for embedding in the ID-card PDF). */
export async function storedPhotoDataUrl(photoUrl: string | null): Promise<string | null> {
  if (!photoUrl) return null;
  const photo = await readStoredPhoto(photoUrl);
  return photo ? `data:${photo.contentType};base64,${photo.buf.toString("base64")}` : null;
}

export function uploadRoot(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");
}

/**
 * Resolve URL path segments (e.g. ["athletes", "x.png"]) to an absolute file
 * path inside the upload root, or null if any segment is unsafe (no "..",
 * no slashes, no hidden files).
 */
export function resolveUploadPath(segments: string[]): string | null {
  if (!safeSegments(segments)) return null;
  const root = path.resolve(uploadRoot());
  const full = path.resolve(root, ...segments);
  return full.startsWith(root + path.sep) ? full : null;
}

/** Map a server-folder photo URL ("/api/files/athletes/x.png") to its file on disk. */
export function filePathForUrl(url: string): string | null {
  const segments = segmentsOf(url);
  return segments && segments[0] !== BLOB_SEGMENT ? resolveUploadPath(segments) : null;
}
