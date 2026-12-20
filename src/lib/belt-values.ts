// Single source of truth for belt enum values (mirrors prisma `Belt`). Imported
// by zod schemas across routers so every belt input accepts both systems.
export const BELT_VALUES = [
  "WHITE",
  "YELLOW",
  "ORANGE",
  "GREEN",
  "BLUE",
  "PURPLE",
  "BROWN",
  "BLACK",
  "BLACK_1_DAN",
  "BLACK_2_DAN",
  "BLACK_3_DAN",
  "BLACK_4_DAN",
  "BLACK_5_DAN",
  "BLACK_6_DAN",
  "BLACK_7_DAN",
  "BLACK_8_DAN",
  "CORAL",
  "RED_WHITE",
  "RED",
] as const;

export const GRADING_SYSTEM_VALUES = ["TRADITIONAL", "BJJ"] as const;
