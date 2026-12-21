import { describe, expect, it } from 'vitest';
import { scoreAnswer } from './scoring.js';

describe('scoreAnswer', () => {
  it.each([
    [0, 15],
    [5_000, 15],
    [5_001, 14],
    [8_000, 14],
    [8_001, 13],
    [11_000, 13],
    [11_001, 12],
    [14_000, 12],
    [14_001, 11],
    [17_000, 11],
    [17_001, 10],
    [3_600_000, 10],
  ])('gives a right answer after %i ms %i stars', (elapsedMs, stars) => {
    expect(scoreAnswer(true, elapsedMs)).toBe(stars);
  });

  it.each([0, 5_000, 60_000])('gives a wrong answer after %i ms nothing', (elapsedMs) => {
    expect(scoreAnswer(false, elapsedMs)).toBe(0);
  });
});
