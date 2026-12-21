import { describe, expect, it } from 'vitest';
import { dhakaDayStart, dhakaWeekStart, showWindow } from './schedule.js';

describe('showWindow', () => {
  it('runs from 9 PM to midnight in Dhaka', () => {
    expect(showWindow('2027-01-31')).toEqual({
      opensAt: new Date('2027-01-31T15:00:00Z'),
      closesAt: new Date('2027-01-31T18:00:00Z'),
    });
  });

  it('opens at 10:30 PM in Ramadan', () => {
    expect(showWindow('2027-02-09', true)).toEqual({
      opensAt: new Date('2027-02-09T16:30:00Z'),
      closesAt: new Date('2027-02-09T18:00:00Z'),
    });
  });
});

describe('dhakaDayStart', () => {
  it.each([
    ['just before midnight in Dhaka', '2027-01-10T17:59:59Z', '2027-01-09T18:00:00Z'],
    ['at midnight in Dhaka', '2027-01-10T18:00:00Z', '2027-01-10T18:00:00Z'],
    ['in the afternoon', '2027-01-11T09:00:00Z', '2027-01-10T18:00:00Z'],
  ])('finds the start of the day %s', (_case, now, start) => {
    expect(dhakaDayStart(new Date(now))).toEqual(new Date(start));
  });
});

describe('dhakaWeekStart', () => {
  // 2027-01-09 is a Saturday.
  it.each([
    ['on Saturday at midnight', '2027-01-09T00:00:00+06:00', '2027-01-09T00:00:00+06:00'],
    ['just before that', '2027-01-08T23:59:59+06:00', '2027-01-02T00:00:00+06:00'],
    ['on Sunday', '2027-01-10T12:00:00+06:00', '2027-01-09T00:00:00+06:00'],
    ['on Friday night', '2027-01-15T23:59:59+06:00', '2027-01-09T00:00:00+06:00'],
  ])('finds the start of the week %s', (_case, now, start) => {
    expect(dhakaWeekStart(new Date(now))).toEqual(new Date(start));
  });
});
