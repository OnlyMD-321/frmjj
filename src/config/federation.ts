// Real federation reference data (sources: frmjj.ma, cnom.org.ma).
// Single source of truth for contact details and the regional structure.

export const FEDERATION = {
  nameFr: "Fédération Royale Marocaine de Ju-Jitsu",
  nameAr: "الجامعة الملكية المغربية للجو جيتسو",
  nameEn: "Royal Moroccan Federation of Ju-Jitsu",
  acronym: "FRMJJ",
  president: "Abdelkarim Balk",
  address: "Passage Karrakchou, entrée B, 21 bis, appartement 25, avenue Allal Ben Abdellah, 10020 Rabat",
  city: "Rabat",
  phone: "+212 5 37 73 29 51",
  email: "frmjujitsu.secretariat@gmail.com",
  website: "https://www.frmjj.ma",
  facebook: "https://www.facebook.com/FRMJJ/",
} as const;

/**
 * The full set of competition disciplines recognised by the Ju-Jitsu
 * International Federation (JJIF) and practised under the FRMJJ.
 * (Sources: jjif.sport.) Each carries trilingual label + description and the
 * year it was introduced internationally.
 */
export interface Discipline {
  key: string;
  since?: number;
  labelFr: string;
  labelAr: string;
  labelEn: string;
  descFr: string;
  descAr: string;
  descEn: string;
}

export const DISCIPLINES: readonly Discipline[] = [
  {
    key: "fighting",
    labelFr: "Fighting System",
    labelAr: "نظام القتال (فايتينغ)",
    labelEn: "Fighting System",
    descFr:
      "Combat en trois phases : frappes à distance (Partie 1), projections et amenées au sol (Partie 2), puis contrôle au sol, clés et étranglements (Partie 3). Les points sont marqués dans chaque phase.",
    descAr:
      "نزال من ثلاث مراحل: اللكمات والركلات عن بُعد (المرحلة 1)، الرميات والإسقاط (المرحلة 2)، ثم التحكم الأرضي والمفاصل والخنق (المرحلة 3). تُحتسب النقاط في كل مرحلة.",
    descEn:
      "Three-phase combat: striking at distance (Part 1), throws and takedowns (Part 2), then ground control, locks and chokes (Part 3). Points are scored in each phase.",
  },
  {
    key: "newaza",
    labelFr: "Ne-Waza (Jiu-Jitsu)",
    labelAr: "نيـوازا (جيو جيتسو)",
    labelEn: "Ne-Waza (Jiu-Jitsu)",
    descFr:
      "Combat au sol de type grappling : amenées au sol, contrôle des positions et soumissions (clés et étranglements), sans frappes. Pratiqué avec et sans kimono (Gi / No-Gi).",
    descAr:
      "نزال أرضي من نوع المصارعة الأرضية: الإسقاط والتحكم في الوضعيات والإخضاع (مفاصل وخنق) دون لكمات، بالكيمونو وبدونه.",
    descEn:
      "Grappling-style ground fighting: takedowns, positional control and submissions (locks and chokes), without striking. Practised with and without the gi (Gi / No-Gi).",
  },
  {
    key: "duo",
    labelFr: "Duo System",
    labelAr: "نظام الثنائي (ديو)",
    labelEn: "Duo System",
    descFr:
      "Deux partenaires de la même équipe démontrent des techniques de défense face à une série d'attaques annoncées par l'arbitre. Jugé sur le réalisme, la vitesse et le contrôle. Catégories hommes, femmes et mixte.",
    descAr:
      "يقوم لاعبان من نفس الفريق بعرض تقنيات الدفاع ضد سلسلة من الهجمات يعلنها الحكم. يُحكَّم على الواقعية والسرعة والتحكم. فئات الرجال والنساء والمختلط.",
    descEn:
      "Two partners from the same team demonstrate defensive techniques against a series of attacks called by the referee. Judged on realism, speed and control. Men, women and mixed categories.",
  },
  {
    key: "show",
    since: 2014,
    labelFr: "Show System",
    labelAr: "نظام العرض (شو)",
    labelEn: "Show System",
    descFr:
      "Démonstration chorégraphiée de techniques d'autodéfense, exécutée de manière dynamique et spectaculaire. Jugée sur le contenu technique, le réalisme et la valeur de présentation.",
    descAr:
      "عرض تقني مُصمَّم لتقنيات الدفاع عن النفس يُؤدَّى بشكل ديناميكي ومُبهر. يُحكَّم على المحتوى التقني والواقعية وقيمة العرض.",
    descEn:
      "Choreographed demonstration of self-defence techniques performed dynamically and spectacularly. Judged on technical content, realism and presentation value.",
  },
  {
    key: "contact",
    since: 2017,
    labelFr: "Contact Ju-Jitsu",
    labelAr: "جو جيتسو الاحتكاك (كونتاكت)",
    labelEn: "Contact Ju-Jitsu",
    descFr:
      "Discipline de combat en contact continu combinant frappes et corps-à-corps avec soumissions, dans un format de combat ininterrompu.",
    descAr:
      "تخصص قتالي بالاحتكاك المستمر يجمع بين اللكمات والاشتباك مع الإخضاع، في صيغة نزال متواصل.",
    descEn:
      "Continuous full-contact combat discipline combining striking and grappling with submissions, in an uninterrupted fighting format.",
  },
] as const;

/** Standard JJIF age divisions used across competitions. */
export const AGE_DIVISIONS = [
  { key: "u16", fr: "U16 (Cadets)", ar: "أقل من 16", en: "U16 (Cadets)" },
  { key: "u18", fr: "U18 (Juniors)", ar: "أقل من 18", en: "U18 (Juniors)" },
  { key: "u21", fr: "U21 (Espoirs)", ar: "أقل من 21", en: "U21 (Espoirs)" },
  { key: "adults", fr: "Seniors (Adultes)", ar: "الكبار", en: "Adults (Seniors)" },
  { key: "masters", fr: "Masters (+30)", ar: "ماسترز (+30)", en: "Masters (+30)" },
] as const;

/** International / continental affiliations. */
export const AFFILIATIONS = [
  { key: "jjif", name: "Ju-Jitsu International Federation (JJIF)", logo: "/logos/federation/jjif-logo.png" },
  { key: "jjau", name: "African Ju-Jitsu Union (JJAU)", logo: "/logos/federation/jjau-logo.png" },
  { key: "unajj", name: "North African Ju-Jitsu Union (UNAJJ)", logo: "/logos/federation/unajj-logo.png" },
] as const;

/**
 * FRMJJ regional leagues (ligues régionales) as confirmed by the federation
 * side on 2026-12-12: 7 leagues (NOT one per administrative region). `slug` is
 * the stable URL segment; the seed creates/updates a League row per entry and
 * deactivates (hides, never deletes) any league row not in this list.
 *
 * An entry may carry `name` to override the generated "Ligue <region>" names.
 * "Ligue de Sahara" is the official name confirmed on 2026-12-20 (the AR/EN
 * labels are direct translations of it).
 */
export const REGIONS = [
  { slug: "rabat-sale-kenitra", fr: "Rabat-Salé-Kénitra", ar: "الرباط سلا القنيطرة", en: "Rabat-Sale-Kenitra" },
  { slug: "casablanca-settat", fr: "Casablanca-Settat", ar: "الدار البيضاء سطات", en: "Casablanca-Settat" },
  { slug: "marrakech-safi", fr: "Marrakech-Safi", ar: "مراكش آسفي", en: "Marrakech-Safi" },
  { slug: "tanger-tetouan-al-hoceima", fr: "Tanger-Tétouan-Al Hoceïma", ar: "طنجة تطوان الحسيمة", en: "Tangier-Tetouan-Al Hoceima" },
  { slug: "fes-meknes", fr: "Fès-Meknès", ar: "فاس مكناس", en: "Fes-Meknes" },
  { slug: "souss-massa", fr: "Souss-Massa", ar: "سوس ماسة", en: "Souss-Massa" },
  {
    slug: "sahara",
    fr: "Sahara",
    ar: "الصحراء",
    en: "Sahara",
    name: { fr: "Ligue de Sahara", ar: "عصبة الصحراء", en: "Sahara League" },
  },
] as const;
