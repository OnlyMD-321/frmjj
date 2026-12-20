/**
 * Pure bracket-generation algorithms. No DB or framework dependencies so they
 * are trivially unit-testable. The tournament router persists the output.
 */

export interface Seed {
  registrationId: string;
  seed?: number | null;
}

export interface GeneratedMatch {
  round: number; // 1 = first round
  matchNumber: number; // position within the round (0-based)
  registrationA: string | null; // null = BYE
  registrationB: string | null;
  /** Index of the match in the NEXT round this winner feeds into. */
  feedsIntoMatchNumber: number;
}

/** Next power of two ≥ n. */
function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Standard single-elimination seeding order for a bracket of `size` slots
 * (size is a power of two). Returns 1-based seed positions, e.g. for 4:
 * [1, 4, 3, 2] so #1 and #2 only meet in the final.
 */
function seedOrder(size: number): number[] {
  let rounds = [1, 2];
  while (rounds.length < size) {
    const next: number[] = [];
    const total = rounds.length * 2 + 1;
    for (const s of rounds) {
      next.push(s);
      next.push(total - s);
    }
    rounds = next;
  }
  return rounds;
}

/**
 * Build a single-elimination bracket. Competitors are placed by seed (seeded
 * entries first, the rest in input order). Empty slots become BYEs.
 */
export function singleElimination(entries: Seed[]): GeneratedMatch[] {
  const ordered = [...entries].sort((a, b) => (a.seed ?? 1e9) - (b.seed ?? 1e9));
  const size = nextPow2(Math.max(2, ordered.length));
  const order = seedOrder(size); // 1-based positions

  // Map seed position -> registration (or null for BYE).
  const slots: (string | null)[] = order.map((pos) => ordered[pos - 1]?.registrationId ?? null);

  const matches: GeneratedMatch[] = [];
  let roundSlots = slots;
  let round = 1;
  while (roundSlots.length >= 2) {
    const count = roundSlots.length / 2;
    for (let i = 0; i < count; i++) {
      matches.push({
        round,
        matchNumber: i,
        registrationA: roundSlots[i * 2],
        registrationB: roundSlots[i * 2 + 1],
        feedsIntoMatchNumber: Math.floor(i / 2),
      });
    }
    // Winners placeholder for the next round.
    roundSlots = new Array(count).fill(null);
    round++;
  }
  return matches;
}

/** Round-robin pairings (circle method). Each inner array is one round. */
export function roundRobin(registrationIds: string[]): Array<Array<[string, string]>> {
  const players = [...registrationIds];
  if (players.length % 2 === 1) players.push("__BYE__");
  const n = players.length;
  const rounds: Array<Array<[string, string]>> = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < n / 2; i++) {
      const a = players[i];
      const b = players[n - 1 - i];
      if (a !== "__BYE__" && b !== "__BYE__") pairs.push([a, b]);
    }
    // rotate, keeping the first player fixed
    players.splice(1, 0, players.pop()!);
    rounds.push(pairs);
  }
  return rounds;
}
