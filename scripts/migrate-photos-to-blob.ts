/**
 * One-time move of athlete photos from the server folder (/api/files/...) to
 * the private Vercel Blob store, updating athlete.photoUrl. Safe to re-run: only rows still
 * pointing at /api/files are processed; a missing file is reported, not fatal.
 *
 *   BLOB_READ_WRITE_TOKEN=... DATABASE_URL=... npm run photos:to-blob
 *
 * Run it from the machine that holds the storage folder (UPLOAD_DIR).
 */
import "dotenv/config";
import { readFile } from "fs/promises";
import { PrismaClient } from "@prisma/client";
import {
  blobStorageEnabled,
  detectImageType,
  filePathForUrl,
  FILES_URL_PREFIX,
  saveAthletePhoto,
} from "../src/lib/uploads";

const prisma = new PrismaClient();

async function main() {
  if (!blobStorageEnabled()) {
    console.error("✗ Set BLOB_READ_WRITE_TOKEN (Vercel → Storage → your Blob store) first.");
    process.exit(1);
  }
  const rows = await prisma.athlete.findMany({
    // Server-folder photos only (private-Blob ones are "/api/files/b/…").
    where: { photoUrl: { startsWith: `${FILES_URL_PREFIX}/`, not: { startsWith: `${FILES_URL_PREFIX}/b/` } } },
    select: { id: true, photoUrl: true },
  });
  console.info(`${rows.length} photo(s) to move`);

  let moved = 0;
  for (const row of rows) {
    const file = filePathForUrl(row.photoUrl!);
    try {
      if (!file) throw new Error("unsafe path");
      const buf = await readFile(file);
      const ext = detectImageType(buf);
      if (!ext) throw new Error("not a JPG/PNG/WebP image");
      const url = await saveAthletePhoto(row.id, buf, ext);
      await prisma.athlete.update({ where: { id: row.id }, data: { photoUrl: url } });
      moved++;
      console.info(`✓ ${row.id} → ${url}`);
    } catch (e) {
      console.warn(`✗ ${row.id} (${row.photoUrl}): ${(e as Error).message}`);
    }
  }
  console.info(`Done: ${moved}/${rows.length} moved.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
