const CORRECT_STARS = 10;
const MAX_SPEED_BONUS = 5;

// The measured time includes message delivery and reading the question, so the
// full bonus is generous. Tune both after the speed test on real phones (P1.6).
const FULL_BONUS_MS = 5_000;
const LOSE_ONE_STAR_EVERY_MS = 3_000;

/** Stars for one answer: 10 if right, plus up to 5 for speed. `elapsedMs` is measured by the server. */
export function scoreAnswer(correct: boolean, elapsedMs: number): number {
  if (!correct) return 0;
  const lost = Math.ceil(Math.max(0, elapsedMs - FULL_BONUS_MS) / LOSE_ONE_STAR_EVERY_MS);
  return CORRECT_STARS + Math.max(0, MAX_SPEED_BONUS - lost);
}
