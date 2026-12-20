// Shared, client-safe belt labels (FR). Used across admin views.
export const BELT_LABEL: Record<string, string> = {
  WHITE: "Blanche",
  YELLOW: "Jaune",
  ORANGE: "Orange",
  GREEN: "Verte",
  BLUE: "Bleue",
  PURPLE: "Violette",
  BROWN: "Marron",
  BLACK: "Noire",
  BLACK_1_DAN: "Noire 1ᵉ Dan",
  BLACK_2_DAN: "Noire 2ᵉ Dan",
  BLACK_3_DAN: "Noire 3ᵉ Dan",
  BLACK_4_DAN: "Noire 4ᵉ Dan",
  BLACK_5_DAN: "Noire 5ᵉ Dan",
  BLACK_6_DAN: "Noire 6ᵉ Dan",
  BLACK_7_DAN: "Noire 7ᵉ Dan",
  BLACK_8_DAN: "Noire 8ᵉ Dan",
  CORAL: "Corail",
  RED_WHITE: "Rouge & blanche",
  RED: "Rouge",
};

export const beltLabel = (belt: string): string => BELT_LABEL[belt] ?? belt;

export const isBlackBelt = (belt: string): boolean => belt.startsWith("BLACK");
