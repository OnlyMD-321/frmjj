/**
 * Load prisma/data/sportdata-mar.json (made by `npm run sportdata:fetch`) into
 * the Sportdata register (table sportdata_profiles).
 *
 *   npm run sportdata:import
 *
 * Rules (decided 2026-12-20):
 *  - Duo/Show pair profiles (two people under one name, no results of their
 *    own) are skipped; their results stay in the championship articles.
 *  - Profiles with exactly the same name are merged into one record.
 *  - Safe to rerun: results are refreshed, and a profile already added to a
 *    club keeps its link to that athlete.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient, type Gender } from "@prisma/client";
import type { SportdataProfileFile, SportdataResult } from "./fetch-sportdata";

const prisma = new PrismaClient();

export function sportdataNameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]+/g, " ")
    .trim();
}

/** "HOUMINE SEIFEDDINE" + heading "SEIFEDDINE HOUMINE" → last HOUMINE, first SEIFEDDINE. */
function splitName(
  listName: string,
  cardName: string | null,
): { firstName: string; lastName: string } | null {
  if (!cardName) return null;
  const words = listName.split(" ");
  for (let k = 1; k < words.length; k++) {
    const last = words.slice(0, k).join(" ");
    const first = words.slice(k).join(" ");
    if (cardName === `${first} ${last}`)
      return { firstName: first, lastName: last };
  }
  return null;
}

function genderOf(results: SportdataResult[]): Gender | null {
  const female = results.some((r) => /\b(FEMALE|WOMEN)\b/.test(r.category));
  const male = results.some((r) => /\b(MALE|MEN)\b/.test(r.category));
  if (female && !male) return "FEMALE";
  if (male && !female) return "MALE";
  return null;
}

/** Two people under one name: no results of their own and a 4+ word name. */
const isPair = (p: SportdataProfileFile) =>
  p.results.length === 0 && p.listName.split(" ").length >= 4;

async function main() {
  const file = join(process.cwd(), "prisma/data/sportdata-mar.json");
  const { profiles } = JSON.parse(readFileSync(file, "utf8")) as {
    profiles: SportdataProfileFile[];
  };

  const groups = new Map<string, SportdataProfileFile[]>();
  let pairs = 0;
  for (const p of profiles) {
    if (isPair(p)) {
      pairs++;
      continue;
    }
    const key = sportdataNameKey(p.listName);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  let created = 0;
  let updated = 0;
  for (const [nameKey, group] of groups) {
    const results = group
      .flatMap((p) => p.results)
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || a.category.localeCompare(b.category),
      );
    const named = group.find((p) => splitName(p.listName, p.cardName));
    const split = named ? splitName(named.listName, named.cardName) : null;
    const data = {
      fullName: group[0].listName,
      firstName: split?.firstName ?? null,
      lastName: split?.lastName ?? null,
      gender: genderOf(results),
      sportdataIds: group.map((p) => p.sportdataId),
      results: results as unknown as object,
    };
    const existing = await prisma.sportdataProfile.findUnique({
      where: { nameKey },
      select: { id: true },
    });
    if (existing) {
      await prisma.sportdataProfile.update({ where: { nameKey }, data }); // athleteId untouched
      updated++;
    } else {
      await prisma.sportdataProfile.create({ data: { nameKey, ...data } });
      created++;
    }
  }

  const total = await prisma.sportdataProfile.count();
  const linked = await prisma.sportdataProfile.count({
    where: { athleteId: { not: null } },
  });
  console.info(
    `Sportdata register: ${created} created, ${updated} updated, ${pairs} pair profiles skipped.`,
  );
  console.info(
    `  ${total} athletes in the register, ${linked} already added to a club.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
