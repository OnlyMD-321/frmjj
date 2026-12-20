import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";

/**
 * Public history of Moroccan ju-jitsu. Every fact below is stated in the
 * source named in the article itself. Collected on 2026-12-20:
 *  - Sportdata (JJIF Ranking): official results of the African Championships
 *    2019, 2023, 2024 and 2025 → prisma/data/african-championships.json.
 *    Where the press and Sportdata disagree, Sportdata wins (decided
 *    2026-12-20); press medal totals are therefore not used.
 *  - Le Matin, 19/05/2019, "La sélection nationale d'Afrique honorée"
 *    https://lematin.ma/selection-nationale-dafrique-honoree/316255.html
 *  - Casapress, 28/07/2023, Coupe du Trône 2022-2023
 *    https://casapress.net/40180-afficher-article.html
 *  - Raay Al Mouwatin, 18/09/2026, "الجوجيتسو المغربي.. من جامعة فتية إلى حضور إفريقي متصاعد"
 *    http://raayalmouwatin.com/2026/09/18/
 *  - Wikipedia, "Morocco at the 2017 World Games", "Morocco at the 2022 World Games";
 *    "African Ju-Jitsu Championships" (edition numbers, 2024 dates).
 * No quotes, photos or personal data beyond what the sources publish.
 */
export async function seedHistory(prisma: PrismaClient) {
  // ---- Coupe du Trône 2022-2023 (final played, venue and date published) ----
  const season2223 = await prisma.season.upsert({
    where: { name: "2022-2023" },
    update: {},
    create: { name: "2022-2023", startDate: new Date("2022-09-01"), endDate: new Date("2023-08-31") },
  });
  const throneCup2023 = {
    name: "Coupe du Trône 2022-2023 — Finale",
    level: "THRONE_CUP" as const,
    status: "COMPLETED" as const,
    seasonId: season2223.id,
    startDate: new Date("2023-07-23"),
    endDate: new Date("2023-07-23"),
    location: "Salle couverte Mohamed Amjid Bourkoun",
    city: "Casablanca",
    description:
      "Finale de la Coupe du Trône 2022-2023 entre les ligues Casablanca-Settat, Marrakech-Safi et Rabat-Salé. Vainqueur : Ligue Casablanca-Settat, pour la deuxième fois consécutive. (Source : Casapress, 28/07/2023.)",
  };
  await prisma.tournament.upsert({
    where: { slug: "coupe-du-trone-2023" },
    update: throneCup2023,
    create: { slug: "coupe-du-trone-2023", ...throneCup2023 },
  });

  // ---- Articles ---------------------------------------------------------------
  const posts: Array<{
    slug: string;
    publishedAt: Date;
    fr: { title: string; excerpt: string; body: string };
    ar: { title: string; excerpt: string; body: string };
    en: { title: string; excerpt: string; body: string };
  }> = [
    {
      slug: "coupe-du-trone-2023-casablanca-settat",
      publishedAt: new Date("2023-07-28"),
      fr: {
        title: "Coupe du Trône 2022-2023 : la Ligue Casablanca-Settat conserve son titre",
        excerpt: "Finale le 23 juillet 2023 à Casablanca : deuxième sacre consécutif pour Casablanca-Settat.",
        body: `La finale de la Coupe du Trône de la saison 2022-2023 s'est jouée le dimanche 23 juillet 2023 à la salle couverte Mohamed Amjid Bourkoun, à Casablanca.

Trois ligues s'étaient qualifiées : Casablanca-Settat, Marrakech-Safi et Rabat-Salé. La Ligue Casablanca-Settat l'a emporté, pour la deuxième fois consécutive.

Le président de la Fédération assistait à la finale.

(Source : Casapress, 28 juillet 2023.)`,
      },
      ar: {
        title: "كأس العرش 2022-2023: عصبة الدار البيضاء-سطات تحتفظ باللقب",
        excerpt: "النهائي يوم 23 يوليوز 2023 بالدار البيضاء: تتويج ثانٍ على التوالي لعصبة الدار البيضاء-سطات.",
        body: `أقيم نهائي كأس العرش لموسم 2022-2023 يوم الأحد 23 يوليوز 2023 بالقاعة المغطاة محمد أمجيد بوركون بالدار البيضاء.

تأهلت إلى النهائي ثلاث عصب: الدار البيضاء-سطات، ومراكش-آسفي، والرباط-سلا. وتُوّجت عصبة الدار البيضاء-سطات باللقب للمرة الثانية على التوالي.

وحضر رئيس الجامعة هذا النهائي.

(المصدر: كازابريس، 28 يوليوز 2023.)`,
      },
      en: {
        title: "Throne Cup 2022-2023: Casablanca-Settat League retains its title",
        excerpt: "Final on 23 July 2023 in Casablanca: a second title in a row for Casablanca-Settat.",
        body: `The final of the 2022-2023 Throne Cup was held on Sunday 23 July 2023 at the Mohamed Amjid Bourkoun covered hall in Casablanca.

Three leagues had qualified: Casablanca-Settat, Marrakech-Safi and Rabat-Salé. The Casablanca-Settat League won, for the second year in a row.

The federation's president attended the final.

(Source: Casapress, 28 July 2023.)`,
      },
    },
    {
      slug: "seif-eddine-houmine-world-games",
      publishedAt: new Date("2026-12-20"),
      fr: {
        title: "Seif-Eddine Houmine, triple médaillé des World Games",
        excerpt: "Or et bronze à Wrocław en 2017, champion d'Afrique en 2019, argent à Birmingham en 2022 : le parcours du combattant marocain en Ne-Waza.",
        body: `Seif-Eddine Houmine a porté les couleurs du Maroc aux World Games, les jeux mondiaux des sports non olympiques.

• World Games 2017, Wrocław (Pologne) : médaille d'or en Ne-Waza +94 kg et médaille de bronze en Ne-Waza toutes catégories.
• Championnat d'Afrique 2019 : médaille d'or en Ne-Waza seniors +94 kg.
• World Games 2022, Birmingham (États-Unis) : médaille d'argent en Ne-Waza toutes catégories, le 16 juillet 2022 — seule médaille marocaine en ju-jitsu de ces Jeux.

(Sources : Wikipédia — « Morocco at the 2017 World Games » et « Morocco at the 2022 World Games » ; Sportdata, résultats officiels JJIF du Championnat d'Afrique 2019.)`,
      },
      ar: {
        title: "سيف الدين حومين، صاحب ثلاث ميداليات في الألعاب العالمية",
        excerpt: "ذهبية وبرونزية في فروتسواف 2017، وبطل إفريقيا 2019، وفضية في برمنغهام 2022: مسار المصارع المغربي في النيوازا.",
        body: `مثّل سيف الدين حومين المغرب في الألعاب العالمية، وهي ألعاب الرياضات غير الأولمبية.

• الألعاب العالمية 2017، فروتسواف (بولندا): ميدالية ذهبية في النيوازا فوق 94 كلغ، وميدالية برونزية في النيوازا المفتوح.
• البطولة الإفريقية 2019: ميدالية ذهبية في النيوازا للكبار فوق 94 كلغ.
• الألعاب العالمية 2022، برمنغهام (الولايات المتحدة): ميدالية فضية في النيوازا المفتوح يوم 16 يوليوز 2022، وهي الميدالية المغربية الوحيدة في الجوجيتسو في هذه الدورة.

(المصادر: ويكيبيديا — «Morocco at the 2017 World Games» و«Morocco at the 2022 World Games»؛ Sportdata، النتائج الرسمية للبطولة الإفريقية 2019.)`,
      },
      en: {
        title: "Seif-Eddine Houmine, three-time World Games medallist",
        excerpt: "Gold and bronze in Wrocław in 2017, African champion in 2019, silver in Birmingham in 2022: the Moroccan Ne-Waza fighter's record.",
        body: `Seif-Eddine Houmine has represented Morocco at the World Games, the multi-sport games for non-Olympic sports.

• 2017 World Games, Wrocław (Poland): gold in men's Ne-Waza +94 kg and bronze in men's Ne-Waza open.
• 2019 African Championships: gold in adult men's Ne-Waza +94 kg.
• 2022 World Games, Birmingham (United States): silver in men's Ne-Waza open on 16 July 2022, Morocco's only ju-jitsu medal at those Games.

(Sources: Wikipedia — "Morocco at the 2017 World Games" and "Morocco at the 2022 World Games"; Sportdata, official JJIF results of the 2019 African Championships.)`,
      },
    },
    {
      slug: "rabat-siege-union-africaine-ju-jitsu",
      publishedAt: new Date("2024-07-14"),
      fr: {
        title: "Rabat devient le siège de la fédération africaine de Ju-Jitsu",
        excerpt: "Réunie à Rabat le 14 juillet 2024, l'assemblée générale a approuvé à l'unanimité le transfert du siège depuis Maurice.",
        body: `Le 14 juillet 2024, l'assemblée générale réunie à Rabat a approuvé à l'unanimité le transfert du siège de la fédération africaine de Ju-Jitsu de l'île Maurice vers Rabat.

Le président de la Fédération Royale Marocaine de Ju-Jitsu a été élu premier vice-président de l'instance africaine. Rabat accueille également le siège de la fédération nord-africaine.

(Source : Raay Al Mouwatin, 18 septembre 2026.)`,
      },
      ar: {
        title: "الرباط مقراً للاتحاد الإفريقي للجوجيتسو",
        excerpt: "صادق الجمع العام المنعقد بالرباط يوم 14 يوليوز 2024 بالإجماع على نقل المقر من موريشيوس.",
        body: `صادق الجمع العام المنعقد بالرباط يوم 14 يوليوز 2024 بالإجماع على نقل مقر الاتحاد الإفريقي للجوجيتسو من موريشيوس إلى الرباط.

وانتُخب رئيس الجامعة الملكية المغربية للجوجيتسو نائباً أول لرئيس الهيئة الإفريقية. كما تحتضن الرباط مقر اتحاد شمال إفريقيا.

(المصدر: رأي المواطن، 18 شتنبر 2026.)`,
      },
      en: {
        title: "Rabat becomes the seat of the African Ju-Jitsu federation",
        excerpt: "Meeting in Rabat on 14 July 2024, the general assembly unanimously approved moving the seat from Mauritius.",
        body: `On 14 July 2024, the general assembly held in Rabat unanimously approved moving the seat of the African Ju-Jitsu federation from Mauritius to Rabat.

The president of the Royal Moroccan Federation of Ju-Jitsu was elected first vice-president of the African body. Rabat also hosts the seat of the North African federation.

(Source: Raay Al Mouwatin, 18 September 2026.)`,
      },
    },
    {
      slug: "jujitsu-marocain-presence-africaine",
      publishedAt: new Date("2026-09-18"),
      fr: {
        title: "Le Ju-Jitsu marocain, d'une jeune fédération à une présence africaine",
        excerpt: "Créée en novembre 2017, la fédération a organisé trois championnats d'Afrique et prépare de nouveaux rendez-vous internationaux.",
        body: `Fondée en novembre 2017, la Fédération Royale Marocaine de Ju-Jitsu a organisé le Championnat d'Afrique à trois reprises : à Benguerir en 2019, puis à Marrakech en 2023 et en 2024. Le Maroc a également participé à l'édition 2025 à Tunis.

En 2025, une délégation de cinq pratiquants et entraîneurs a pris part aux Jeux de la solidarité islamique à Riyad.

La presse annonçait en septembre 2026 que le Maroc accueillerait trois événements internationaux à partir de novembre 2026, dont un Open méditerranéen et un championnat d'Afrique du Nord (Égypte, Maroc, Tunisie, Libye, Mauritanie). Dates et lieux : à confirmer par la Fédération.

(Source : Raay Al Mouwatin, 18 septembre 2026.)`,
      },
      ar: {
        title: "الجوجيتسو المغربي.. من جامعة فتية إلى حضور إفريقي متصاعد",
        excerpt: "تأسست الجامعة في نونبر 2017، ونظمت البطولة الإفريقية ثلاث مرات، وتستعد لمواعيد دولية جديدة.",
        body: `تأسست الجامعة الملكية المغربية للجوجيتسو في نونبر 2017، ونظمت البطولة الإفريقية ثلاث مرات: ببنجرير سنة 2019، ثم بمراكش سنتي 2023 و2024. كما شارك المغرب في دورة 2025 بتونس.

وفي سنة 2025، شارك وفد من خمسة ممارسين ومدربين في ألعاب التضامن الإسلامي بالرياض.

وأعلنت الصحافة في شتنبر 2026 أن المغرب سيحتضن ثلاث تظاهرات دولية ابتداءً من نونبر 2026، من بينها دوري البحر الأبيض المتوسط المفتوح وبطولة شمال إفريقيا (مصر، المغرب، تونس، ليبيا، موريتانيا). التواريخ والأماكن: تُؤكدها الجامعة لاحقاً.

(المصدر: رأي المواطن، 18 شتنبر 2026.)`,
      },
      en: {
        title: "Moroccan Ju-Jitsu: from a young federation to an African presence",
        excerpt: "Founded in November 2017, the federation has hosted three African Championships and is preparing new international events.",
        body: `Founded in November 2017, the Royal Moroccan Federation of Ju-Jitsu has hosted the African Championships three times: in Benguerir in 2019, then in Marrakesh in 2023 and 2024. Morocco also took part in the 2025 edition in Tunis.

In 2025, a delegation of five athletes and coaches took part in the Islamic Solidarity Games in Riyadh.

The press reported in September 2026 that Morocco would host three international events from November 2026, including a Mediterranean Open and a North African championship (Egypt, Morocco, Tunisia, Libya, Mauritania). Dates and venues: to be confirmed by the federation.

(Source: Raay Al Mouwatin, 18 September 2026.)`,
      },
    },
  ];

  posts.push(...championshipPosts());

  for (const p of posts) {
    const translations = [
      { locale: "FR" as const, ...p.fr },
      { locale: "AR" as const, ...p.ar },
      { locale: "EN" as const, ...p.en },
    ];
    await prisma.post.upsert({
      where: { slug: p.slug },
      update: { status: "PUBLISHED", publishedAt: p.publishedAt, translations: { deleteMany: {}, create: translations } },
      create: { slug: p.slug, status: "PUBLISHED", publishedAt: p.publishedAt, translations: { create: translations } },
    });
  }

  return { posts: posts.length };
}

// ---- African Championships, generated from the Sportdata extract ------------

type Lang = "fr" | "ar" | "en";
interface Medal { rank: 1 | 2 | 3; name: string; category: string }
interface ChampEvent { eventId: number; url: string; date: string; city: string; medals: Medal[] }

const WORDS: Record<Lang, Record<string, string>> = {
  fr: { ADULTS: "Seniors", "JIU-JITSU": "Ne-Waza", "JIU-JITSU NO-GI": "Ne-Waza No-Gi", "JU-JITSU FIGHTING": "Fighting", "JU-JITSU CONTACT HIF": "Contact", "JU-JITSU DUO": "Duo", "JU-JITSU SHOW": "Show", FEMALE: "Femmes", MALE: "Hommes", WOMEN: "Femmes", MEN: "Hommes", MIXED: "Mixte", KG: "kg" },
  ar: { ADULTS: "كبار", "JIU-JITSU": "نيوازا", "JIU-JITSU NO-GI": "نيوازا بدون بذلة", "JU-JITSU FIGHTING": "القتال", "JU-JITSU CONTACT HIF": "الاحتكاك", "JU-JITSU DUO": "الثنائي", "JU-JITSU SHOW": "العرض", FEMALE: "إناث", MALE: "ذكور", WOMEN: "إناث", MEN: "ذكور", MIXED: "مختلط", KG: "كلغ" },
  en: { ADULTS: "Adults", "JIU-JITSU": "Ne-Waza", "JIU-JITSU NO-GI": "Ne-Waza No-Gi", "JU-JITSU FIGHTING": "Fighting", "JU-JITSU CONTACT HIF": "Contact", "JU-JITSU DUO": "Duo", "JU-JITSU SHOW": "Show", FEMALE: "Women", MALE: "Men", WOMEN: "Women", MEN: "Men", MIXED: "Mixed", KG: "kg" },
};

/** "ADULTS JU-JITSU FIGHTING FEMALE -63 KG" → "Seniors · Fighting · Femmes -63 kg". */
function category(raw: string, lang: Lang): string {
  const w = WORDS[lang];
  const m = raw.match(/^(ADULTS|U\d+)\s+(JIU-JITSU NO-GI|JIU-JITSU|JU-JITSU FIGHTING|JU-JITSU CONTACT HIF|JU-JITSU DUO|JU-JITSU SHOW)\s+(FEMALE|MALE|WOMEN|MEN|MIXED)\s*(.*)$/);
  if (!m) return raw;
  const age = m[1] === "ADULTS" ? w.ADULTS : m[1];
  const weight = m[4] ? " " + m[4].replace(/\s*KG$/i, " " + w.KG) : "";
  return `${age} · ${w[m[2]]} · ${w[m[3]]}${weight}`;
}

/** Names are published in capitals: show them in title case, order unchanged. */
function displayName(raw: string): string {
  return raw.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, sep: string, c: string) => sep + c.toUpperCase());
}

function medalList(e: ChampEvent, lang: Lang): string {
  const heads: Record<Lang, string[]> = {
    fr: ["Médailles d'or", "Médailles d'argent", "Médailles de bronze"],
    ar: ["الميداليات الذهبية", "الميداليات الفضية", "الميداليات البرونزية"],
    en: ["Gold medals", "Silver medals", "Bronze medals"],
  };
  const colon = lang === "fr" ? " :" : ":";
  return ([1, 2, 3] as const)
    .map((rank) => {
      const lines = e.medals
        .filter((m) => m.rank === rank)
        .map((m) => `• ${displayName(m.name)} — ${category(m.category, lang)}`);
      return lines.length ? `${heads[lang][rank - 1]} (${lines.length})${colon}\n${lines.join("\n")}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

const INTRO: Record<number, Record<Lang, string>> = {
  19: {
    fr: "Benguerir a accueilli en 2019 le Championnat d'Afrique de Ju-Jitsu : environ 300 combattants de 15 pays, dont 60 athlètes marocains (Le Matin, 19 mai 2019). La fédération, créée un an et demi plus tôt, y disputait sa première grande échéance.",
    ar: "احتضنت بنجرير سنة 2019 البطولة الإفريقية للجوجيتسو بمشاركة نحو 300 مصارع من 15 دولة، من بينهم 60 رياضياً مغربياً (Le Matin، 19 ماي 2019). وكانت أول تظاهرة كبرى للجامعة التي تأسست قبل ذلك بسنة ونصف.",
    en: "Benguerir hosted the 2019 African Ju-Jitsu Championships: about 300 fighters from 15 countries, including 60 Moroccan athletes (Le Matin, 19 May 2019). It was the first major event for the federation, founded a year and a half earlier.",
  },
  79: {
    fr: "Marrakech a accueilli en novembre 2023 la 10e édition des Championnats d'Afrique de Ju-Jitsu.",
    ar: "احتضنت مراكش في نونبر 2023 الدورة العاشرة من البطولة الإفريقية للجوجيتسو.",
    en: "Marrakesh hosted the 10th African Ju-Jitsu Championships in November 2023.",
  },
  104: {
    fr: "Le Maroc a accueilli à Marrakech, du 10 au 15 décembre 2024, la 11e édition des Championnats d'Afrique de Ju-Jitsu, avec des épreuves seniors et U18.",
    ar: "احتضن المغرب بمراكش، من 10 إلى 15 دجنبر 2024، الدورة الحادية عشرة من البطولة الإفريقية للجوجيتسو، بمنافسات للكبار ولأقل من 18 سنة.",
    en: "Morocco hosted the 11th African Ju-Jitsu Championships in Marrakesh from 10 to 15 December 2024, with adult and U18 events.",
  },
  132: {
    fr: "En décembre 2025, la sélection marocaine s'est déplacée à Tunis pour le Championnat d'Afrique de Ju-Jitsu, avec des épreuves seniors et U21.",
    ar: "في دجنبر 2025، شارك المنتخب المغربي في البطولة الإفريقية للجوجيتسو بتونس، بمنافسات للكبار ولأقل من 21 سنة.",
    en: "In December 2025, the Moroccan team travelled to Tunis for the African Ju-Jitsu Championships, with adult and U21 events.",
  },
};

const SLUGS: Record<number, string> = {
  19: "benguerir-championnat-afrique-2019",
  79: "maroc-hote-championnat-afrique-2023",
  104: "marrakech-championnat-afrique-2024",
  132: "tunis-championnat-afrique-2025",
};

function championshipPosts() {
  const file = join(process.cwd(), "prisma/data/african-championships.json");
  const data = JSON.parse(readFileSync(file, "utf8")) as { events: ChampEvent[] };
  return data.events.map((e) => {
    const [g, s, b] = ([1, 2, 3] as const).map((r) => e.medals.filter((m) => m.rank === r).length);
    const n = e.medals.length;
    const year = e.date.slice(0, 4);
    const cityAr = ({ Benguerir: "بنجرير", Marrakech: "مراكش", Tunis: "تونس" } as Record<string, string>)[e.city] ?? e.city;
    const cityEn = e.city === "Marrakech" ? "Marrakesh" : e.city;
    return {
      slug: SLUGS[e.eventId],
      publishedAt: new Date(e.date),
      fr: {
        title: `Championnat d'Afrique ${year} à ${e.city} : ${n} médailles pour le Maroc`,
        excerpt: `${g} en or, ${s} en argent et ${b} en bronze pour les athlètes marocains, selon les résultats officiels.`,
        body: `${INTRO[e.eventId].fr}\n\nSelon les résultats officiels publiés sur Sportdata, les athlètes marocains ont obtenu ${n} médailles : ${g} en or, ${s} en argent et ${b} en bronze.\n\n${medalList(e, "fr")}\n\n(Source : résultats officiels JJIF sur Sportdata — ${e.url}. Noms tels que publiés.)`,
      },
      ar: {
        title: `البطولة الإفريقية ${year} ب${cityAr}: ${n} ميدالية للمغرب`,
        excerpt: `${g} ذهبية و${s} فضية و${b} برونزية للرياضيين المغاربة، حسب النتائج الرسمية.`,
        body: `${INTRO[e.eventId].ar}\n\nحسب النتائج الرسمية المنشورة على Sportdata، أحرز الرياضيون المغاربة ${n} ميدالية: ${g} ذهبية و${s} فضية و${b} برونزية.\n\n${medalList(e, "ar")}\n\n(المصدر: النتائج الرسمية للاتحاد الدولي على Sportdata — ${e.url}. الأسماء كما نُشرت.)`,
      },
      en: {
        title: `${year} African Championships in ${cityEn}: ${n} medals for Morocco`,
        excerpt: `${g} gold, ${s} silver and ${b} bronze for Moroccan athletes, according to the official results.`,
        body: `${INTRO[e.eventId].en}\n\nAccording to the official results published on Sportdata, Moroccan athletes won ${n} medals: ${g} gold, ${s} silver and ${b} bronze.\n\n${medalList(e, "en")}\n\n(Source: official JJIF results on Sportdata — ${e.url}. Names as published.)`,
      },
    };
  });
}
