/**
 * CI-10 for the copy that ships outside the catalog: every line of the account pages and the
 * zone preview, in both languages, under the strictest voice. The walk is over the objects,
 * so a line added later is covered without a list to update.
 */

import { lintAlertText } from '@fire-watch/contracts';
import { describe, expect, it } from 'vitest';

import { ACCOUNT_DOWNLOAD_COPY } from './account-download-copy.js';
import { ALERT_DECISION_COPY } from './alert-decision-copy.js';
import { CONFIRM_EMAIL_COPY } from './confirm-email-copy.js';
import { ZONE_PREVIEW_COPY } from './zone-preview-copy.js';

/** Every string in `value`, templates called with stand-in arguments, by dotted path. */
function lines(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const template = value as (...args: string[]) => string;
    return [[path, template('Тест', 'Тест')]];
  }
  if (typeof value !== 'object' || value === null) throw new Error(`Unexpected copy at ${path}`);
  return Object.entries(value).flatMap(([key, child]) => lines(child, `${path}.${key}`));
}

const COPY = {
  decision: ALERT_DECISION_COPY,
  confirmation: CONFIRM_EMAIL_COPY,
  download: ACCOUNT_DOWNLOAD_COPY,
  zones: ZONE_PREVIEW_COPY,
};

describe.each(Object.entries(COPY))('%s copy', (_name, copy) => {
  const bg = lines(copy.bg, 'copy');
  const en = lines(copy.en, 'copy');

  it('passes the never-send lint in both languages', () => {
    for (const [path, text] of [...bg, ...en]) {
      expect(lintAlertText(text, { voice: 'own' }), `${path}: ${text}`).toEqual([]);
    }
  });

  it('is translated line by line, never left in the other language or empty', () => {
    expect(bg.map(([path]) => path)).toEqual(en.map(([path]) => path));
    const english = new Map(en);
    for (const [path, text] of bg) {
      if (path === 'copy.status.idle') continue;
      expect(text, path).toMatch(/[а-я]/iu);
      expect(english.get(path)?.replaceAll('Тест', ''), path).toMatch(/^[^а-я]+$/iu);
    }
  });
});

it('never reads a missing decision as "no fire"', () => {
  expect(ALERT_DECISION_COPY.en.codes.not_evaluated).toContain('does not rule out a fire');
  expect(ALERT_DECISION_COPY.bg.codes.not_evaluated).toContain('не изключва пожар');
});
