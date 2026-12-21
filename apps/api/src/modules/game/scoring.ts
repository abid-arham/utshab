const CORRECT_STARS = 10;
const MAX_SPEED_BONUS = 5;

// The measured time includes sending the question (about a second) and reading it,
// so the full bonus is generous.
const FULL_BONUS_MS = 5_000;
const LOSE_ONE_STAR_EVERY_MS = 3_000;

/** Stars for one answer: 10 if right, plus up to 5 for speed. `elapsedMs` runs from asking to the tap. */
export function scoreAnswer(correct: boolean, elapsedMs: number): number {
  if (!correct) return 0;
  const lost = Math.ceil(Math.max(0, elapsedMs - FULL_BONUS_MS) / LOSE_ONE_STAR_EVERY_MS);
  return CORRECT_STARS + Math.max(0, MAX_SPEED_BONUS - lost);
}
