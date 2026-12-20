/**
 * Test accounts + first clubs for the federation's acceptance testing
 * (decided 2026-12-20). Safe to re-run: existing clubs/accounts are left as
 * they are (passwords are only set when an account is created).
 *
 *   DATABASE_URL=... npm run accounts:test
 *
 * Creates:
 *  - 7 clubs (name + city only; no season affiliation — approving them is part
 *    of the tests). Budokan du Maroc (Casablanca); Rabat and Marrakech clubs
 *    found in public directories (clubs.ma, webmartial, bjjmorocco, Facebook),
 *    affiliation to be confirmed by the federation.
 *  - 3 federation admins (1 SUPER_ADMIN, 2 FEDERATION_ADMIN), 1 LEAGUE_ADMIN
 *    per active league, 1 CLUB_ADMIN per club above. Emails use the reserved
 *    test domain frmjj.test.
 *
 * New passwords are written ONLY to docs/private/comptes-de-test.json
 * (ignored by Git) — never printed.
 */
import "dotenv/config";
import crypto from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { PrismaClient, type UserRole } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { slugify } from "../src/lib/utils";
import { REGIONS } from "../src/config/federation";

const prisma = new PrismaClient();
const DOMAIN = "frmjj.test";
const OUT = path.join(process.cwd(), "docs", "private", "comptes-de-test.json");

const CLUBS: Array<{ name: string; city: string; league: string; source: string }> = [
  { name: "Budokan du Maroc", city: "Casablanca", league: "casablanca-settat", source: "Fourni par la fédération" },
  { name: "Club Aiki-kai", city: "Rabat", league: "rabat-sale-kenitra", source: "webmartial.com" },
  { name: "De La Riva Rabat", city: "Rabat", league: "rabat-sale-kenitra", source: "clubs.ma" },
  { name: "Checkmat Morocco", city: "Rabat", league: "rabat-sale-kenitra", source: "facebook.com/CheckmatMoroccobjj" },
  { name: "MBT Jiu Jitsu Marrakech", city: "Marrakech", league: "marrakech-safi", source: "clubs.ma" },
  { name: "Underground Academy", city: "Marrakech", league: "marrakech-safi", source: "webmartial.com" },
  { name: "LINAO Club de BJJ Marrakesh", city: "Marrakech", league: "marrakech-safi", source: "bjjmorocco.com" },
];

/** 16 chars from an unambiguous alphabet, always with lower, upper, digit, symbol. */
function newPassword(): string {
  const sets = ["abcdefghjkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!@#%*-_+?"];
  const all = sets.join("");
  const chars = sets.map((s) => s[crypto.randomInt(s.length)]);
  while (chars.length < 16) chars.push(all[crypto.randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

interface Row { group: string; scope: string; name: string; email: string; role: UserRole; password: string | null }

async function main() {
  // Existing credentials file (re-runs keep passwords already recorded).
  let previous: Row[] = [];
  try {
    previous = JSON.parse(await readFile(OUT, "utf8")).accounts ?? [];
  } catch {
    /* first run */
  }
  const known = new Map(previous.map((r) => [r.email, r.password]));
  const rows: Row[] = [];

  async function account(group: string, scope: string, name: string, email: string, role: UserRole, link: { leagueId?: string; clubId?: string }) {
    const existing = await prisma.user.findUnique({ where: { email } });
    let password: string | null = known.get(email) ?? null;
    if (!existing) {
      password = newPassword();
      await prisma.user.create({
        data: { email, name, role, passwordHash: await hashPassword(password), leagueId: link.leagueId ?? null, clubId: link.clubId ?? null },
      });
    }
    rows.push({ group, scope, name, email, role, password });
  }

  // Federation admins
  await account("Fédération", "Toute la fédération", "Administrateur test 1", `admin1@${DOMAIN}`, "SUPER_ADMIN", {});
  await account("Fédération", "Toute la fédération", "Administrateur test 2", `admin2@${DOMAIN}`, "FEDERATION_ADMIN", {});
  await account("Fédération", "Toute la fédération", "Administrateur test 3", `admin3@${DOMAIN}`, "FEDERATION_ADMIN", {});

  // One league admin per active league
  for (const r of REGIONS) {
    const league = await prisma.league.findUnique({ where: { slug: r.slug } });
    if (!league || !league.isActive) throw new Error(`League ${r.slug} missing — run the seed first`);
    await account("Ligues", league.name, `Admin ${league.name} (test)`, `ligue.${r.slug}@${DOMAIN}`, "LEAGUE_ADMIN", { leagueId: league.id });
  }

  // Clubs + one club admin each
  for (const c of CLUBS) {
    const league = await prisma.league.findUniqueOrThrow({ where: { slug: c.league } });
    const slug = slugify(c.name);
    const club = await prisma.club.upsert({
      where: { slug },
      update: {},
      create: { slug, name: c.name, city: c.city, leagueId: league.id },
    });
    await account("Clubs", `${club.name} — ${c.city} (${league.name})`, `Admin ${club.name} (test)`, `club.${slug}@${DOMAIN}`, "CLUB_ADMIN", { clubId: club.id });
  }

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ createdAt: new Date().toISOString(), clubs: CLUBS, accounts: rows }, null, 2));
  const created = rows.filter((r) => !previous.some((p) => p.email === r.email)).length;
  console.info(`✓ ${rows.length} accounts (${created} new), ${CLUBS.length} clubs. Credentials: docs/private/comptes-de-test.json`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
