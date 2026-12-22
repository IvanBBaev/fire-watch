import { describe, expect, it } from 'vitest';

import { parseCoordinates } from './coordinates.js';

describe('parseCoordinates', () => {
  it('reads decimal pairs with the separators people paste', () => {
    expect(parseCoordinates('42.6977, 23.3219')).toStrictEqual({ lat: 42.6977, lon: 23.3219 });
    expect(parseCoordinates('42.6977 23.3219')).toStrictEqual({ lat: 42.6977, lon: 23.3219 });
    expect(parseCoordinates('42.6977;23.3219')).toStrictEqual({ lat: 42.6977, lon: 23.3219 });
    expect(parseCoordinates('-12.5, -45')).toStrictEqual({ lat: -12.5, lon: -45 });
  });

  it('reads the Bulgarian decimal comma', () => {
    expect(parseCoordinates('42,6977 23,3219')).toStrictEqual({ lat: 42.6977, lon: 23.3219 });
    expect(parseCoordinates('42,6977; 23,3219')).toStrictEqual({ lat: 42.6977, lon: 23.3219 });
  });

  it('reads two decimal-comma fractions with a spaced comma between them', () => {
    expect(parseCoordinates('42,6977, 23,3219')).toEqual({ lat: 42.6977, lon: 23.3219 });
    expect(parseCoordinates('−42,69 ,\u00a0+23,32')).toEqual({ lat: -42.69, lon: 23.32 });
    expect(parseCoordinates('42,69,23,32')).toBeNull();
    expect(parseCoordinates('42,69, 23')).toBeNull();
    expect(parseCoordinates('42, 23, 1')).toBeNull();
  });

  it('normalizes pasted spacing without joining separate digits', () => {
    const spaces = ' '.repeat(10000);
    expect(parseCoordinates('42.5' + spaces + '23')).toEqual({ lat: 42.5, lon: 23 });
    expect(parseCoordinates('42' + spaces + 'X')).toBeNull();
    expect(parseCoordinates('42°С;\t23°И')).toEqual({ lat: 42, lon: 23 });
    expect(parseCoordinates('4 2°С 23°И')).toBeNull();
  });

  it('swaps a GeoJSON-order pair only when the swap is unambiguous', () => {
    expect(parseCoordinates('123.5, 42.1')).toStrictEqual({ lat: 42.1, lon: 123.5 });
    // Both readings valid: latitude first, as written.
    expect(parseCoordinates('23.32, 42.69')).toStrictEqual({ lat: 23.32, lon: 42.69 });
    expect(parseCoordinates('123, 123')).toBeNull();
  });

  it('reads degrees-minutes-seconds in either alphabet', () => {
    const latin = parseCoordinates('42°41\'49"N 23°19\'18"E');
    expect(latin?.lat).toBeCloseTo(42.6969, 3);
    expect(latin?.lon).toBeCloseTo(23.3217, 3);
    const cyrillic = parseCoordinates('42°41′49″ С, 23°19′18″ И');
    expect(cyrillic?.lat).toBeCloseTo(42.6969, 3);
    expect(cyrillic?.lon).toBeCloseTo(23.3217, 3);
    const west = parseCoordinates("10°30'S 20°15'W");
    expect(west?.lat).toBeCloseTo(-10.5, 5);
    expect(west?.lon).toBeCloseTo(-20.25, 5);
  });

  it('accepts fractional degrees, minutes or seconds as the last component', () => {
    expect(parseCoordinates('23,25°И 42.5°С')).toEqual({ lat: 42.5, lon: 23.25 });
    const minutes = parseCoordinates('42 30,5′N 23 15.5′E');
    expect(minutes?.lat).toBeCloseTo(42 + 30.5 / 60);
    expect(minutes?.lon).toBeCloseTo(23 + 15.5 / 60);
    const seconds = parseCoordinates('42°30′1,5″С 23°15′2.5″И');
    expect(seconds?.lat).toBeCloseTo(42.5 + 1.5 / 3600, 6);
    expect(seconds?.lon).toBeCloseTo(23.25 + 2.5 / 3600, 6);
  });

  it.each([
    '42°N,,23°E',
    '42°N; , 23°E',
    ',42°N 23°E',
    '42°N 23°E;',
    '42′N 23′E',
    '42°49″N 23°19′E',
    '42.5°30′N 23°19′E',
    '42°30,5′15″С 23°19′И',
    '−0°30′N 23°19′E',
    '42°60′N 23°19′E',
    '42°41′60″N 23°19′E',
    '90°01′N 23°19′E',
    '42°41′N 180°01′E',
  ])('does not invent a map target from ambiguous or invalid components in %s', (input) => {
    expect(parseCoordinates(input)).toBeNull();
  });

  it('is null for names and junk, so search falls through to places', () => {
    for (const input of ['София', 'Sofia', '42', '42.1', '42.1, 23.2, 1', '', 'N 42 E']) {
      expect(parseCoordinates(input), input).toBeNull();
    }
  });
});
