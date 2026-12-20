import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";

/**
 * Storage for user uploads (athlete photos).
 *
 * - On Vercel (a Blob store is connected: BLOB_READ_WRITE_TOKEN or
 *   BLOB_STORE_ID is set) files go to Vercel Blob — Vercel's own disk is
 *   temporary, so a server folder would lose them.
 * - Otherwise (local development, Docker) they go to a server folder OUTSIDE
 *   /public — Next.js only serves /public files that existed at build time —
 *   under UPLOAD_DIR (default <project>/storage/uploads) and are served by
 *   /api/files/[...path].
 */
export function blobStorageEnabled(): boolean {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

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
      access: "public",
      addRandomSuffix: true, // unguessable, never-overwritten URL per upload
      contentType: CONTENT_TYPE[ext],
    });
    return blob.url;
  }
  const dir = path.join(uploadRoot(), "athletes");
  await mkdir(dir, { recursive: true });
  const filename = `${athleteId}-${Date.now()}.${ext}`;
  await writeFile(path.join(dir, filename), buf);
  return `${FILES_URL_PREFIX}/athletes/${filename}`;
}

/** True for an https URL in a Vercel Blob public store. */
export function isBlobUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/**
 * Read a stored photo (for embedding in the ID-card PDF) as a data URL. Only
 * our own storage is read — Blob URLs or /api/files paths — never arbitrary
 * URLs (no server-side requests to addresses an attacker could choose).
 */
export async function storedPhotoDataUrl(photoUrl: string | null): Promise<string | null> {
  if (!photoUrl) return null;
  try {
    if (isBlobUrl(photoUrl)) {
      const res = await fetch(photoUrl, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      const ext = detectImageType(buf);
      return ext ? `data:${CONTENT_TYPE[ext]};base64,${buf.toString("base64")}` : null;
    }
    const file = filePathForUrl(photoUrl);
    const mime = file ? MIME_BY_EXT[path.extname(file).toLowerCase()] : undefined;
    if (!file || !mime) return null;
    return `data:${mime};base64,${(await readFile(file)).toString("base64")}`;
  } catch {
    return null;
  }
}

export function uploadRoot(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");
}

/** Public URL prefix served by src/app/api/files/[...path]/route.ts. */
export const FILES_URL_PREFIX = "/api/files";

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Resolve URL path segments (e.g. ["athletes", "x.png"]) to an absolute file
 * path inside the upload root, or null if any segment is unsafe (no "..",
 * no slashes, no hidden files).
 */
export function resolveUploadPath(segments: string[]): string | null {
  if (segments.length === 0 || !segments.every((s) => SAFE_SEGMENT.test(s) && !s.includes(".."))) {
    return null;
  }
  const root = path.resolve(uploadRoot());
  const full = path.resolve(root, ...segments);
  return full.startsWith(root + path.sep) ? full : null;
}

/** Map a stored photo URL ("/api/files/athletes/x.png") to its file on disk. */
export function filePathForUrl(url: string): string | null {
  if (!url.startsWith(`${FILES_URL_PREFIX}/`)) return null;
  return resolveUploadPath(url.slice(FILES_URL_PREFIX.length + 1).split("/"));
}

export const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
