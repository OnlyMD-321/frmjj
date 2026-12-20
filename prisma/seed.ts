import "dotenv/config";
import { PrismaClient, type Belt, type Athlete, type League, type Season } from "@prisma/client";
import bcrypt from "bcryptjs";
import { FEDERATION, REGIONS } from "../src/config/federation";
import { createQrToken } from "../src/lib/qr";

const prisma = new PrismaClient();

/**
 * Seed real federation reference data plus clearly-marked SAMPLE content so the
 * prototype is fully browsable.
 *
 * NOTE ON CONTENT: The federation identity (name, president, address, phone,
 * email) come from frmjj.ma / cnom.org.ma (kept as-is for now; not re-verified
 * because frmjj.ma is currently unreachable). The 7 regional leagues are the
 * list confirmed by the federation side (see src/config/federation.ts).
 * The 3 launch/national news articles, clubs, athletes and the national
 * championship bracket below are SAMPLE data for demonstration — replace them
 * via the admin portal before going live.
 */
async function main() {
  // Demo data (demo accounts with a known password, sample clubs/athletes,
  // sample news and championship) only with --demo, and never in production.
  const withDemo = process.argv.includes("--demo");
  if (withDemo && (process.env.NODE_ENV === "production" || process.env.VERCEL)) {
    throw new Error("Refusing to seed demo data in production. Run without --demo.");
  }

  // ---- Seasons (1 September → 31 August) -----------------------------------
  // 2025-2026 is kept as history; 2026-2027 is the active season (calendrier
  // national FRMJJ 2026-2027). Exactly one season is active.
  await prisma.season.upsert({
    where: { name: "2025-2026" },
    update: {},
    create: { name: "2025-2026", startDate: new Date("2025-09-01"), endDate: new Date("2026-08-31") },
  });
  const season = await prisma.$transaction(async (tx) => {
    await tx.season.updateMany({ where: { isActive: true, name: { not: "2026-2027" } }, data: { isActive: false } });
    return tx.season.upsert({
      where: { name: "2026-2027" },
      update: { isActive: true },
      create: {
        name: "2026-2027",
        startDate: new Date("2026-09-01"),
        endDate: new Date("2027-08-31"),
        isActive: true,
      },
    });
  });

  // ---- Regional leagues (the 7 confirmed by the federation side) -----------
  // No contact details: earlier seeds invented "<slug>@frmjj.ma" addresses,
  // which are cleared here until real league contacts are provided.
  const leagues: League[] = [];
  for (const r of REGIONS) {
    const official = "name" in r ? r.name : null;
    const name = official?.fr ?? `Ligue ${r.fr}`;
    const displayNames = [
      { locale: "FR" as const, displayName: official?.fr ?? `Ligue ${r.fr} de Ju-Jitsu` },
      { locale: "AR" as const, displayName: official?.ar ?? `عصبة ${r.ar} للجو جيتسو` },
      { locale: "EN" as const, displayName: official?.en ?? `${r.en} Ju-Jitsu League` },
    ];
    const league = await prisma.league.upsert({
      where: { slug: r.slug },
      update: { name, region: r.fr, email: null, isActive: true },
      create: { slug: r.slug, name, region: r.fr },
    });
    // Keep display names in sync (only the displayName; descriptions untouched).
    for (const t of displayNames) {
      await prisma.leagueTranslation.upsert({
        where: { leagueId_locale: { leagueId: league.id, locale: t.locale } },
        update: { displayName: t.displayName },
        create: { leagueId: league.id, ...t },
      });
    }
    leagues.push(league);
  }
  // Hide (never delete) league rows that are not in the confirmed list.
  await prisma.league.updateMany({
    where: { slug: { notIn: REGIONS.map((r) => r.slug) } },
    data: { isActive: false, email: null },
  });

  // ---- Demo content (local development / presentations only) -------------
  const demo = withDemo ? await seedDemo(season, leagues) : null;

  // ---- Licence-number counter ----------------------------------------------
  // Sequential FRMJJ-0001 numbers are assigned on a licence's first approval.
  // Start the counter after the highest existing number (never move it back).
  const numbered = await prisma.athlete.findMany({
    where: { licenseNo: { startsWith: "FRMJJ-" } },
    select: { licenseNo: true },
  });
  const maxNo = numbered.reduce((m, a) => {
    const n = Number(/^FRMJJ-(\d+)$/.exec(a.licenseNo ?? "")?.[1] ?? 0);
    return Math.max(m, n);
  }, 0);
  const counter = await prisma.counter.findUnique({ where: { key: "licenseNo" } });
  if (!counter || counter.value < maxNo) {
    await prisma.counter.upsert({
      where: { key: "licenseNo" },
      update: { value: maxNo },
      create: { key: "licenseNo", value: maxNo },
    });
  }

  // ---- Continental events hosted by Morocco (re-checked 2026-12-12) --------
  // 2024 — 11th African Ju-Jitsu Championships, Marrakech, 10–15 Dec 2024.
  //   Sources: fr.wikipedia.org/wiki/Championnats_d'Afrique_de_ju-jitsu (edition
  //   + host city); senegal7.com, sersy-group.com, sunuker.com, wiwsport.com,
  //   union.sonapresse.com (dates, medal counts). → PUBLISHED.
  // 2023 — 10th edition, Marrakech; top nation Angola (Wikipedia, citing
  //   sportnewsafrica.com). EXACT DATES NOT CONFIRMED (the 15–19 Nov dates and
  //   "Essaouira" from earlier seeds have no source) → kept as DRAFT (hidden
  //   from the public site). The schema requires dates, so the old ones stay
  //   on the hidden row, marked "à confirmer".
  const season2324 = await prisma.season.upsert({
    where: { name: "2023-2024" },
    update: {},
    create: { name: "2023-2024", startDate: new Date("2023-09-01"), endDate: new Date("2024-08-31") },
  });
  const season2425 = await prisma.season.upsert({
    where: { name: "2024-2025" },
    update: {},
    create: { name: "2024-2025", startDate: new Date("2024-09-01"), endDate: new Date("2025-08-31") },
  });

  const continental = [
    {
      slug: "championnat-afrique-ju-jitsu-2023",
      name: "Championnat d'Afrique de Ju-Jitsu 2023",
      status: "DRAFT" as const, // dates to confirm before publishing
      seasonId: season2324.id,
      start: new Date("2023-11-15"), // UNCONFIRMED — à confirmer
      end: new Date("2023-11-19"), // UNCONFIRMED — à confirmer
      city: "Marrakech",
      description:
        "10e édition des Championnats d'Afrique de Ju-Jitsu, à Marrakech. Meilleure nation : Angola. (Dates à confirmer.)",
    },
    {
      slug: "championnat-afrique-ju-jitsu-2024",
      name: "Championnat d'Afrique de Ju-Jitsu 2024",
      status: "COMPLETED" as const,
      seasonId: season2425.id,
      start: new Date("2024-12-10"),
      end: new Date("2024-12-15"),
      city: "Marrakech",
      description:
        "11e édition des Championnats d'Afrique de Ju-Jitsu, organisée à Marrakech du 10 au 15 décembre 2024.",
    },
  ];
  for (const c of continental) {
    const data = {
      name: c.name,
      status: c.status,
      seasonId: c.seasonId,
      startDate: c.start,
      endDate: c.end,
      city: c.city,
      description: c.description,
    };
    await prisma.tournament.upsert({
      where: { slug: c.slug },
      update: data,
      create: { slug: c.slug, level: "INTERNATIONAL", ...data },
    });
  }

  // ---- Dated news tied to those events (verified facts only) ---------------
  const datedNews = [
    {
      slug: "maroc-hote-championnat-afrique-2023",
      status: "DRAFT" as const, // dates to confirm before publishing
      publishedAt: null,
      fr: { title: "Marrakech, hôte du Championnat d'Afrique de Ju-Jitsu 2023", excerpt: "La 10e édition des Championnats d'Afrique de Ju-Jitsu s'est tenue à Marrakech.", body: "La 10e édition des Championnats d'Afrique de Ju-Jitsu s'est tenue à Marrakech en 2023. L'Angola a terminé meilleure nation.\n\n(Source : Wikipédia — Championnats d'Afrique de ju-jitsu.)" },
      ar: { title: "مراكش تحتضن البطولة الإفريقية للجو جيتسو 2023", excerpt: "احتضنت مراكش الدورة العاشرة من البطولة الإفريقية للجو جيتسو.", body: "احتضنت مراكش سنة 2023 الدورة العاشرة من البطولة الإفريقية للجو جيتسو، وحلّت أنغولا في صدارة الدول.\n\n(المصدر: ويكيبيديا — البطولة الإفريقية للجو جيتسو.)" },
      en: { title: "Marrakesh hosts the 2023 African Ju-Jitsu Championships", excerpt: "The 10th African Ju-Jitsu Championships were held in Marrakesh.", body: "The 10th African Ju-Jitsu Championships were held in Marrakesh in 2023. Angola finished as the top nation.\n\n(Source: Wikipedia — African Ju-Jitsu Championships.)" },
    },
    {
      slug: "marrakech-championnat-afrique-2024",
      status: "PUBLISHED" as const,
      publishedAt: new Date("2024-12-15"),
      fr: { title: "Marrakech, hôte du Championnat d'Afrique de Ju-Jitsu 2024", excerpt: "La 11e édition des Championnats d'Afrique de Ju-Jitsu s'est tenue à Marrakech du 10 au 15 décembre 2024.", body: "Le Maroc a accueilli la 11e édition des Championnats d'Afrique de Ju-Jitsu à Marrakech, du 10 au 15 décembre 2024. Selon la presse, la Tunisie a terminé en tête au nombre de médailles d'or (11 sur 18 médailles), et le Maroc a remporté 34 médailles, dont 9 en or.\n\n(Sources : Wikipédia ; Senegal7, Sersy Group, Sunuker, Wiwsport.)" },
      ar: { title: "مراكش تحتضن البطولة الإفريقية للجو جيتسو 2024", excerpt: "احتضنت مراكش الدورة الحادية عشرة من البطولة الإفريقية للجو جيتسو من 10 إلى 15 دجنبر 2024.", body: "احتضن المغرب الدورة الحادية عشرة من البطولة الإفريقية للجو جيتسو بمراكش، من 10 إلى 15 دجنبر 2024. وحسب الصحافة، تصدّرت تونس الترتيب بعدد الميداليات الذهبية (11 من أصل 18 ميدالية)، فيما أحرز المغرب 34 ميدالية، منها 9 ذهبيات.\n\n(المصادر: ويكيبيديا؛ Senegal7، Sersy Group، Sunuker، Wiwsport.)" },
      en: { title: "Marrakesh hosts the 2024 African Ju-Jitsu Championships", excerpt: "The 11th African Ju-Jitsu Championships were held in Marrakesh from 10 to 15 December 2024.", body: "Morocco hosted the 11th African Ju-Jitsu Championships in Marrakesh from 10 to 15 December 2024. According to press reports, Tunisia topped the table on gold medals (11 of 18 medals), and Morocco won 34 medals, 9 of them gold.\n\n(Sources: Wikipedia; Senegal7, Sersy Group, Sunuker, Wiwsport.)" },
    },
  ];
  for (const p of datedNews) {
    const translations = [
      { locale: "FR" as const, ...p.fr },
      { locale: "AR" as const, ...p.ar },
      { locale: "EN" as const, ...p.en },
    ];
    await prisma.post.upsert({
      where: { slug: p.slug },
      update: {
        status: p.status,
        publishedAt: p.publishedAt,
        translations: { deleteMany: {}, create: translations },
      },
      create: {
        slug: p.slug,
        status: p.status,
        publishedAt: p.publishedAt,
        translations: { create: translations },
      },
    });
  }

  console.info("Seed complete.");
  console.info(`  Federation: ${FEDERATION.acronym} (${FEDERATION.president})`);
  console.info(`  Leagues: ${leagues.length} · Continental events: 2024 published · 2023 kept as DRAFT (dates to confirm)`);
  if (demo) {
    console.info(`  DEMO: ${demo.athletes} athletes · ${demo.posts} sample posts`);
    console.info("  Demo logins — admin@frmjj.ma / league@demo.ma / president@demo.ma  (all: ChangeMe!2026)");
  } else {
    console.info("  No accounts created. Create the federation admin with: npm run admin:create");
  }
}

/** SAMPLE data so the platform is browsable in development. Never in production. */
async function seedDemo(season: Season, leagues: League[]) {
  const passwordHash = await bcrypt.hash("ChangeMe!2026", 12);

  // ---- Users ----------------------------------------------------------------
  await prisma.user.upsert({
    where: { email: "admin@frmjj.ma" },
    update: {},
    create: { email: "admin@frmjj.ma", name: "Super Administrator", role: "SUPER_ADMIN", passwordHash },
  });

  // ---- Sample clubs under Casablanca-Settat & Rabat ------------------------
  const casa = leagues.find((l) => l.slug === "casablanca-settat")!;
  const rabat = leagues.find((l) => l.slug === "rabat-sale-kenitra")!;

  const club = await prisma.club.upsert({
    where: { slug: "club-demo-casa" },
    update: {},
    create: {
      slug: "club-demo-casa",
      name: "Club Démonstration Casablanca",
      leagueId: casa.id,
      city: "Casablanca",
      email: "club@demo.ma",
      president: "Demo President",
    },
  });
  await prisma.club.upsert({
    where: { slug: "club-demo-rabat" },
    update: {},
    create: {
      slug: "club-demo-rabat",
      name: "Club Démonstration Rabat",
      leagueId: rabat.id,
      city: "Rabat",
    },
  });

  // ---- League admin account (SAMPLE, read-only league portal) --------------
  await prisma.user.upsert({
    where: { email: "league@demo.ma" },
    update: {},
    create: { email: "league@demo.ma", name: "League Admin (demo)", role: "LEAGUE_ADMIN", leagueId: casa.id, passwordHash },
  });

  // ---- Club manager account -------------------------------------------------
  await prisma.user.upsert({
    where: { email: "president@demo.ma" },
    update: {},
    create: { email: "president@demo.ma", name: "Club President", role: "CLUB_ADMIN", clubId: club.id, passwordHash },
  });

  // ---- Sample athletes ------------------------------------------------------
  const sampleAthletes: Array<{ first: string; last: string; dob: string; gender: "MALE" | "FEMALE"; system: "TRADITIONAL" | "BJJ"; belt: Belt; weight: number }> = [
    { first: "Yassine", last: "El Amrani", dob: "2002-04-12", gender: "MALE", system: "TRADITIONAL", belt: "BROWN", weight: 76 },
    { first: "Mehdi", last: "Bennani", dob: "2001-08-03", gender: "MALE", system: "TRADITIONAL", belt: "BLACK_1_DAN", weight: 77 },
    { first: "Omar", last: "Tazi", dob: "2003-01-22", gender: "MALE", system: "BJJ", belt: "PURPLE", weight: 75 },
    { first: "Karim", last: "Idrissi", dob: "2000-11-09", gender: "MALE", system: "TRADITIONAL", belt: "BROWN", weight: 78 },
    { first: "Salma", last: "Benjelloun", dob: "2004-06-17", gender: "FEMALE", system: "TRADITIONAL", belt: "BLUE", weight: 57 },
    { first: "Imane", last: "Alaoui", dob: "2003-09-30", gender: "FEMALE", system: "BJJ", belt: "PURPLE", weight: 56 },
  ];
  const athletes: Athlete[] = [];
  for (let i = 0; i < sampleAthletes.length; i++) {
    const a = sampleAthletes[i];
    const athlete = await prisma.athlete.upsert({
      where: { licenseNo: `FRMJJ-${String(i + 1).padStart(4, "0")}` },
      update: {},
      create: {
        licenseNo: `FRMJJ-${String(i + 1).padStart(4, "0")}`,
        firstName: a.first,
        lastName: a.last,
        dateOfBirth: new Date(a.dob),
        gender: a.gender,
        gradingSystem: a.system,
        currentBelt: a.belt,
        weight: a.weight,
        clubId: club.id,
        affiliations: { create: { clubId: club.id } },
      },
    });
    athletes.push(athlete);
  }

  // ---- Demo lifecycle: insurance (active/expiring/pending), a promotion and
  //      an ID card — so the admin org views show all coverage states + a
  //      populated athlete timeline.
  const DAY = 86_400_000;
  const insurancePlan: Array<{ idx: number; status: "ACTIVE" | "PENDING"; expiresAt: Date }> = [
    { idx: 0, status: "ACTIVE", expiresAt: season.endDate },                 // active
    { idx: 1, status: "ACTIVE", expiresAt: new Date(Date.now() + 20 * DAY) }, // expiring soon
    { idx: 2, status: "PENDING", expiresAt: season.endDate },                // pending → alert
    // athletes 3..5 left without insurance → red alerts
  ];
  for (const p of insurancePlan) {
    const at = athletes[p.idx];
    await prisma.insurance.upsert({
      where: { athleteId_seasonId: { athleteId: at.id, seasonId: season.id } },
      update: {},
      create: {
        athleteId: at.id,
        seasonId: season.id,
        status: p.status,
        amount: 150,
        startDate: season.startDate,
        expiresAt: p.expiresAt,
        paidAt: p.status === "ACTIVE" ? season.startDate : null,
      },
    });
  }

  // An approved promotion + an issued ID card for the first athlete.
  const first = athletes[0];
  const hasPromo = await prisma.beltPromotion.findFirst({ where: { athleteId: first.id } });
  if (!hasPromo) {
    await prisma.beltPromotion.create({
      data: {
        athleteId: first.id,
        fromBelt: "BLUE",
        toBelt: "BROWN",
        status: "APPROVED",
        promotedAt: new Date(Date.now() - 120 * DAY),
      },
    });
  }
  // Demo card with a properly signed QR token so /verify works for it.
  const demoCardNo = `FRMJJ-${first.id.slice(-6).toUpperCase()}-DEMO`;
  const demoExpires = new Date(Date.now() + 300 * DAY);
  const demoToken = createQrToken({
    cardNo: demoCardNo,
    athleteId: first.id,
    exp: Math.floor(demoExpires.getTime() / 1000),
  });
  await prisma.idCard.upsert({
    where: { cardNo: demoCardNo },
    update: { qrToken: demoToken, expiresAt: demoExpires },
    create: {
      athleteId: first.id,
      cardNo: demoCardNo,
      qrToken: demoToken,
      belt: first.currentBelt,
      clubName: club.name,
      expiresAt: demoExpires,
    },
  });

  // ---- Sample news (federation-global) -------------------------------------
  const posts = [
    {
      slug: "lancement-plateforme-frmjj",
      fr: { title: "Lancement de la nouvelle plateforme de la FRMJJ", excerpt: "La Fédération se dote d'un système numérique moderne pour les licences, grades et compétitions.", body: "La Fédération Royale Marocaine de Ju-Jitsu lance sa nouvelle plateforme numérique, regroupant la gestion des licences, le suivi des grades, les cartes d'identité numériques et l'organisation des compétitions nationales.\n\nCette plateforme accompagne les ligues régionales et les clubs dans la digitalisation de leurs démarches." },
      ar: { title: "إطلاق المنصة الرقمية الجديدة للجامعة", excerpt: "الجامعة تعتمد نظاماً رقمياً حديثاً للتراخيص والأحزمة والمنافسات.", body: "تطلق الجامعة الملكية المغربية للجو جيتسو منصتها الرقمية الجديدة التي تجمع تدبير التراخيص وتتبع الأحزمة والبطاقات الرقمية وتنظيم المنافسات الوطنية." },
      en: { title: "FRMJJ launches its new digital platform", excerpt: "The federation adopts a modern digital system for licenses, grades and competitions.", body: "The Royal Moroccan Federation of Ju-Jitsu launches its new digital platform, bringing together license management, grade tracking, digital ID cards and the organisation of national competitions." },
    },
    {
      slug: "championnat-national-2026-annonce",
      fr: { title: "Annonce du Championnat National 2026", excerpt: "Le championnat national se tiendra au printemps 2026. Inscriptions ouvertes via les ligues.", body: "Le Championnat National de Ju-Jitsu 2026 réunira les meilleurs athlètes des douze ligues régionales. Les catégories couvrent les systèmes Fighting, Ne-Waza et Duo.\n\nLes clubs sont invités à inscrire leurs athlètes via leur ligue régionale." },
      ar: { title: "الإعلان عن البطولة الوطنية 2026", excerpt: "ستقام البطولة الوطنية في ربيع 2026. التسجيل مفتوح عبر العصب.", body: "ستجمع البطولة الوطنية للجو جيتسو 2026 أفضل الرياضيين من العصب الجهوية الاثنتي عشرة، في فئات تشمل أنظمة القتال ونيوازا والثنائي." },
      en: { title: "2026 National Championship announced", excerpt: "The national championship will be held in spring 2026. Registration open via leagues.", body: "The 2026 National Ju-Jitsu Championship will bring together the best athletes from the twelve regional leagues, across the Fighting, Ne-Waza and Duo systems." },
    },
    {
      slug: "stage-arbitrage-national",
      fr: { title: "Stage national de formation des arbitres", excerpt: "Une session de formation et de certification des arbitres aura lieu à Rabat.", body: "Dans le cadre du développement de l'encadrement technique, la Fédération organise un stage national de formation et de certification des arbitres, conformément aux standards de la JJIF." },
      ar: { title: "دورة وطنية لتكوين الحكام", excerpt: "ستنظَّم دورة لتكوين واعتماد الحكام بالرباط.", body: "في إطار تطوير التأطير التقني، تنظم الجامعة دورة وطنية لتكوين واعتماد الحكام وفق معايير الاتحاد الدولي." },
      en: { title: "National referee training course", excerpt: "A referee training and certification session will be held in Rabat.", body: "As part of technical development, the federation is organising a national referee training and certification course in line with JJIF standards." },
    },
  ];
  for (const p of posts) {
    await prisma.post.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        status: "PUBLISHED",
        publishedAt: new Date(),
        translations: {
          create: [
            { locale: "FR", ...p.fr },
            { locale: "AR", ...p.ar },
            { locale: "EN", ...p.en },
          ],
        },
      },
    });
  }

  // ---- Sample National Championship with a populated bracket ---------------
  const tournament = await prisma.tournament.upsert({
    where: { slug: "championnat-national-2026" },
    update: {},
    create: {
      slug: "championnat-national-2026",
      name: "Championnat National 2026",
      level: "NATIONAL",
      status: "REGISTRATION_OPEN",
      seasonId: season.id,
      startDate: new Date("2026-04-18"),
      endDate: new Date("2026-04-19"),
      city: "Rabat",
      description: "Championnat national réunissant les ligues régionales du Royaume.",
    },
  });

  const menBrown = sampleAthletes
    .map((_, i) => athletes[i])
    .filter((a) => a.gender === "MALE");

  const division = await prisma.division.upsert({
    where: { id: `${tournament.id}-men-77` },
    update: {},
    create: {
      id: `${tournament.id}-men-77`,
      tournamentId: tournament.id,
      name: "Hommes -77kg (Fighting)",
      gender: "MALE",
      beltMin: "PURPLE",
      beltMax: "BLACK_1_DAN",
      weightMax: 77,
    },
  });

  // Confirm 4 male athletes and build a 4-slot single-elim bracket.
  const confirmed = menBrown.slice(0, 4);
  for (let i = 0; i < confirmed.length; i++) {
    await prisma.registration.upsert({
      where: { divisionId_athleteId: { divisionId: division.id, athleteId: confirmed[i].id } },
      update: { status: "CONFIRMED", seed: i + 1 },
      create: { divisionId: division.id, athleteId: confirmed[i].id, clubId: club.id, status: "CONFIRMED", seed: i + 1 },
    });
  }
  if (confirmed.length === 4) {
    const existing = await prisma.match.count({ where: { divisionId: division.id } });
    if (existing === 0) {
      // Round 1: (seed1 v seed4), (seed3 v seed2); Round 2: final.
      const final = await prisma.match.create({
        data: { divisionId: division.id, round: 2, matchNumber: 0, status: "SCHEDULED" },
      });
      await prisma.match.create({
        data: {
          divisionId: division.id, round: 1, matchNumber: 0, status: "SCHEDULED",
          athleteAId: confirmed[0].id, athleteBId: confirmed[3].id, nextMatchId: final.id,
        },
      });
      await prisma.match.create({
        data: {
          divisionId: division.id, round: 1, matchNumber: 1, status: "SCHEDULED",
          athleteAId: confirmed[2].id, athleteBId: confirmed[1].id, nextMatchId: final.id,
        },
      });
    }
  }

  return { athletes: athletes.length, posts: posts.length };
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
