/**
 * Names and codes for the 28 oblasts (ISO 3166-2:BG). The region picker uses these
 * immediately. Only a selected oblast needs the polygon lookup in `oblast-index.ts`.
 *
 * Names live here rather than in the asset: Natural Earth's `name_local` is inconsistent
 * (mixed scripts, "Sofia" twice), and the two Sofias need the disambiguation readers use.
 * They are place names, not voice, so they sit beside the ISO table instead of the
 * message catalogs; the two Sofia labels are the only composed ones.
 *
 * The number (1–28) is the ISO suffix and is wire-stable — it is the `r=` URL member.
 */

import type { Locale } from '../types.js';

export const OBLAST_COUNT = 28;

const NAMES: readonly (readonly [bg: string, en: string])[] = [
  ['Благоевград', 'Blagoevgrad'],
  ['Бургас', 'Burgas'],
  ['Варна', 'Varna'],
  ['Велико Търново', 'Veliko Tarnovo'],
  ['Видин', 'Vidin'],
  ['Враца', 'Vratsa'],
  ['Габрово', 'Gabrovo'],
  ['Добрич', 'Dobrich'],
  ['Кърджали', 'Kardzhali'],
  ['Кюстендил', 'Kyustendil'],
  ['Ловеч', 'Lovech'],
  ['Монтана', 'Montana'],
  ['Пазарджик', 'Pazardzhik'],
  ['Перник', 'Pernik'],
  ['Плевен', 'Pleven'],
  ['Пловдив', 'Plovdiv'],
  ['Разград', 'Razgrad'],
  ['Русе', 'Ruse'],
  ['Силистра', 'Silistra'],
  ['Сливен', 'Sliven'],
  ['Смолян', 'Smolyan'],
  ['София (столица)', 'Sofia City'],
  ['София (област)', 'Sofia Province'],
  ['Стара Загора', 'Stara Zagora'],
  ['Търговище', 'Targovishte'],
  ['Хасково', 'Haskovo'],
  ['Шумен', 'Shumen'],
  ['Ямбол', 'Yambol'],
];

export function isOblastNumber(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= OBLAST_COUNT;
}

export function oblastIso(n: number): string {
  return `BG-${String(n).padStart(2, '0')}`;
}

export function oblastName(n: number, locale: Locale): string {
  const names = NAMES[n - 1];
  if (names === undefined) throw new RangeError(`not an oblast number: ${n}`);
  return locale === 'bg' ? names[0] : names[1];
}

/** All 28, sorted by name in the reader's language — the order of the region picker. */
export function oblastsByName(locale: Locale): readonly { number: number; name: string }[] {
  return NAMES.map((_, i) => ({ number: i + 1, name: oblastName(i + 1, locale) })).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}

export function parseOblast(raw: string | null | undefined): number | null {
  if (raw == null || !/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return isOblastNumber(n) ? n : null;
}
