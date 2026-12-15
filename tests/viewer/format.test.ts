import { describe, expect, it } from 'vitest';
import { romanNumeral, seasonReadout } from '../../src/viewer/format';

describe('romanNumeral', () => {
  it.each([
    [1, 'I'],
    [4, 'IV'],
    [9, 'IX'],
    [14, 'XIV'],
    [40, 'XL'],
    [90, 'XC'],
    [400, 'CD'],
    [737, 'DCCXXXVII'],
    [768, 'DCCLXVIII'],
    [1999, 'MCMXCIX'],
  ])('%i → %s', (n, roman) => {
    expect(romanNumeral(n)).toBe(roman);
  });

  it('rejects numbers it cannot write', () => {
    expect(() => romanNumeral(0)).toThrow();
    expect(() => romanNumeral(-3)).toThrow();
    expect(() => romanNumeral(1.5)).toThrow();
  });
});

describe('seasonReadout', () => {
  it('gives the readable season, the Roman year and the position on the timeline', () => {
    expect(seasonReadout(0, 737, 200)).toEqual({
      season: 'Spring 737 PCE',
      roman: 'DCCXXXVII',
      position: 'season 0 / 200',
    });
    expect(seasonReadout(125, 737, 200)).toEqual({
      season: 'Summer 768 PCE',
      roman: 'DCCLXVIII',
      position: 'season 125 / 200',
    });
  });
});
