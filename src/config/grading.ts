import type { Belt, GradingSystem } from "@prisma/client";

/**
 * The federation grades athletes under two distinct traditions. Each system has
 * its own ordered belt progression and its own labels for the (shared) enum
 * values — e.g. BLACK_1_DAN is "Noire 1ᵉ Dan" in the traditional system but
 * "Noire — 1er degré" in BJJ.
 */
export const GRADING_SYSTEMS: { value: GradingSystem; label: string; short: string }[] = [
  { value: "TRADITIONAL", label: "Ju-Jitsu / Judo traditionnel (japonais)", short: "Traditionnel" },
  { value: "BJJ", label: "Jiu-Jitsu brésilien (BJJ)", short: "BJJ" },
];

export interface BeltOption {
  value: Belt;
  fr: string;
  en: string;
  ar: string;
}

/**
 * Traditional Ju-Jitsu / Judo: kyu colours then Dan grades.
 * Note: the traditional system has NO purple belt (white→yellow→orange→green→
 * blue→brown→black). Purple exists only in BJJ.
 */
export const TRADITIONAL_BELTS: BeltOption[] = [
  { value: "WHITE", fr: "Blanche", en: "White", ar: "بيضاء" },
  { value: "YELLOW", fr: "Jaune", en: "Yellow", ar: "صفراء" },
  { value: "ORANGE", fr: "Orange", en: "Orange", ar: "برتقالية" },
  { value: "GREEN", fr: "Verte", en: "Green", ar: "خضراء" },
  { value: "BLUE", fr: "Bleue", en: "Blue", ar: "زرقاء" },
  { value: "BROWN", fr: "Marron", en: "Brown", ar: "بنية" },
  { value: "BLACK_1_DAN", fr: "Noire 1ᵉ Dan", en: "Black 1st Dan", ar: "سوداء دان 1" },
  { value: "BLACK_2_DAN", fr: "Noire 2ᵉ Dan", en: "Black 2nd Dan", ar: "سوداء دان 2" },
  { value: "BLACK_3_DAN", fr: "Noire 3ᵉ Dan", en: "Black 3rd Dan", ar: "سوداء دان 3" },
  { value: "BLACK_4_DAN", fr: "Noire 4ᵉ Dan", en: "Black 4th Dan", ar: "سوداء دان 4" },
  { value: "BLACK_5_DAN", fr: "Noire 5ᵉ Dan", en: "Black 5th Dan", ar: "سوداء دان 5" },
  { value: "BLACK_6_DAN", fr: "Noire 6ᵉ Dan", en: "Black 6th Dan", ar: "سوداء دان 6" },
  { value: "BLACK_7_DAN", fr: "Noire 7ᵉ Dan", en: "Black 7th Dan", ar: "سوداء دان 7" },
  { value: "BLACK_8_DAN", fr: "Noire 8ᵉ Dan", en: "Black 8th Dan", ar: "سوداء دان 8" },
];

/** Brazilian Jiu-Jitsu adult progression: white → black (+degrees) → coral → red. */
export const BJJ_BELTS: BeltOption[] = [
  { value: "WHITE", fr: "Blanche", en: "White", ar: "بيضاء" },
  { value: "BLUE", fr: "Bleue", en: "Blue", ar: "زرقاء" },
  { value: "PURPLE", fr: "Violette", en: "Purple", ar: "بنفسجية" },
  { value: "BROWN", fr: "Marron", en: "Brown", ar: "بنية" },
  { value: "BLACK", fr: "Noire", en: "Black", ar: "سوداء" },
  { value: "BLACK_1_DAN", fr: "Noire — 1er degré", en: "Black — 1st degree", ar: "سوداء — الدرجة 1" },
  { value: "BLACK_2_DAN", fr: "Noire — 2e degré", en: "Black — 2nd degree", ar: "سوداء — الدرجة 2" },
  { value: "BLACK_3_DAN", fr: "Noire — 3e degré", en: "Black — 3rd degree", ar: "سوداء — الدرجة 3" },
  { value: "BLACK_4_DAN", fr: "Noire — 4e degré", en: "Black — 4th degree", ar: "سوداء — الدرجة 4" },
  { value: "BLACK_5_DAN", fr: "Noire — 5e degré", en: "Black — 5th degree", ar: "سوداء — الدرجة 5" },
  { value: "BLACK_6_DAN", fr: "Noire — 6e degré", en: "Black — 6th degree", ar: "سوداء — الدرجة 6" },
  { value: "CORAL", fr: "Corail (rouge & noire)", en: "Coral (red & black)", ar: "مرجانية" },
  { value: "RED_WHITE", fr: "Rouge & blanche", en: "Red & white", ar: "حمراء وبيضاء" },
  { value: "RED", fr: "Rouge", en: "Red", ar: "حمراء" },
];

export function beltsFor(system: GradingSystem): BeltOption[] {
  return system === "BJJ" ? BJJ_BELTS : TRADITIONAL_BELTS;
}

type Lang = "fr" | "en" | "ar";

/** System-aware belt label; falls back gracefully across systems. */
export function beltLabelFor(
  system: GradingSystem | null | undefined,
  belt: Belt,
  lang: Lang = "fr",
): string {
  const list = system === "BJJ" ? BJJ_BELTS : TRADITIONAL_BELTS;
  const found = list.find((b) => b.value === belt) ?? TRADITIONAL_BELTS.find((b) => b.value === belt);
  return found ? found[lang] : belt;
}
