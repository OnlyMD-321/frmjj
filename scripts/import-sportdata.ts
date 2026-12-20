/**
 * Load prisma/data/sportdata-mar.json (made by `npm run sportdata:fetch`) into
 * the Sportdata register (table sportdata_profiles).
 *
 *   npm run sportdata:import
 *
 * Rules (decided 2026-12-20):
 *  - One register entry per person. Names are compared word by word in any
 *    order, so "BELLAKRIM ADAM" and "ADAM BELLAKRIM" are the same person.
 *  - Duo / Show pair profiles (two people under one name) are split: each
 *    partner gets the pair's results, with the other partner's name, on their
 *    own entry. A partner who has an individual profile is merged into it; a
 *    partner who only competes in Duo / Show gets a new entry.
 *  - Safe to rerun: results are refreshed, an entry already added to a club
 *    keeps its athlete, and entries no longer produced (not added to any
 *    club) are removed.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient, type Gender } from "@prisma/client";
import type {
  SportdataDuoFile,
  SportdataProfileFile,
  SportdataResult,
} from "./fetch-sportdata";

const prisma = new PrismaClient();

/** Upper-case A–Z words, sorted: the same person whatever the word order. */
export function sportdataNameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean)
    .sort()
    .join(" ");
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

interface Person {
  fullName: string;
  profiles: SportdataProfileFile[];
  results: SportdataResult[];
}

async function main() {
  const file = join(process.cwd(), "prisma/data/sportdata-mar.json");
  const { profiles, duos = [] } = JSON.parse(readFileSync(file, "utf8")) as {
    profiles: SportdataProfileFile[];
    duos?: SportdataDuoFile[];
  };

  // Individual profiles, merged by name.
  const people = new Map<string, Person>();
  let pairs = 0;
  for (const p of profiles) {
    if (isPair(p)) {
      pairs++;
      continue;
    }
    const key = sportdataNameKey(p.listName);
    const person = people.get(key) ?? {
      fullName: p.listName,
      profiles: [],
      results: [],
    };
    person.profiles.push(p);
    person.results.push(...p.results);
    people.set(key, person);
  }
  const individuals = people.size;

  // Host country and event type, as published on the individual profiles.
  const eventInfo = new Map<string, SportdataResult>();
  for (const r of profiles.flatMap((p) => p.results))
    eventInfo.set(`${r.date}|${r.event}`, r);

  // Duo / Show: one result per partner.
  let duoOnly = 0;
  for (const d of duos) {
    const info = eventInfo.get(`${d.date}|${d.event}`);
    for (const [self, partner] of [
      [d.partnerA, d.partnerB],
      [d.partnerB, d.partnerA],
    ]) {
      const key = sportdataNameKey(self);
      let person = people.get(key);
      if (!person) {
        person = { fullName: self, profiles: [], results: [] };
        people.set(key, person);
        duoOnly++;
      }
      person.results.push({
        date: d.date,
        event: d.event,
        hostCountry: info?.hostCountry ?? null,
        eventType: info?.eventType ?? "",
        category: d.category,
        rank: d.rank,
        wins: null,
        partner,
        eventId: d.eventId,
      });
    }
  }

  let created = 0;
  let updated = 0;
  const keptIds: string[] = [];
  for (const [nameKey, person] of people) {
    const results = person.results.sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.category.localeCompare(b.category),
    );
    const named = person.profiles.find((p) => splitName(p.listName, p.cardName));
    const split = named ? splitName(named.listName, named.cardName) : null;
    const sportdataIds = person.profiles.map((p) => p.sportdataId);
    const data = {
      nameKey,
      fullName: person.fullName,
      firstName: split?.firstName ?? null,
      lastName: split?.lastName ?? null,
      gender: genderOf(results),
      sportdataIds,
      results: results as unknown as object,
    };
    // Same name, or (after a change of name format) same Sportdata profile.
    const existing =
      (await prisma.sportdataProfile.findUnique({
        where: { nameKey },
        select: { id: true },
      })) ??
      (sportdataIds.length > 0
        ? await prisma.sportdataProfile.findFirst({
            where: {
              sportdataIds: { hasSome: sportdataIds },
              id: { notIn: keptIds },
            },
            select: { id: true },
          })
        : null);
    if (existing) {
      // athleteId untouched
      await prisma.sportdataProfile.update({ where: { id: existing.id }, data });
      keptIds.push(existing.id);
      updated++;
    } else {
      const row = await prisma.sportdataProfile.create({
        data,
        select: { id: true },
      });
      keptIds.push(row.id);
      created++;
    }
  }

  const removed = await prisma.sportdataProfile.deleteMany({
    where: { id: { notIn: keptIds }, athleteId: null },
  });

  const total = await prisma.sportdataProfile.count();
  const linked = await prisma.sportdataProfile.count({
    where: { athleteId: { not: null } },
  });
  console.info(
    `Read ${profiles.length} profiles (${pairs} pair profiles) and ${duos.length} Duo / Show results.`,
  );
  console.info(
    `  ${individuals} individual athletes, ${duoOnly} more who only compete in Duo / Show.`,
  );
  console.info(
    `Sportdata register: ${created} created, ${updated} updated, ${removed.count} removed.`,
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
