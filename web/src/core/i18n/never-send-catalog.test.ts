/**
 * CI-10 over the UI copy: every message the web can render, linted by the never-send
 * rules (`@fire-watch/contracts`), in both languages.
 *
 * The lint was written for the alert templates the gateway sends, but the rules are about
 * what the product is allowed to claim, not about which transport carries the claim. A
 * reader who opens the map is told the same things by the same organisation, so the UI
 * catalogs are linted by the same function over the same rule list — which is why that
 * function now lives in the shared contracts package and not under `server/`.
 *
 * Coverage is exhaustive by construction, not by diligence: {@link renderCatalog} walks
 * the catalog object rather than a written-down list of keys, and throws on a template it
 * has no arguments for. A message added to `messages.ts` tomorrow is linted on the next
 * run, or this file goes red. Nothing gets added quietly.
 */

import { lintAlertText, type AlertLintRuleId, type NeverSendContext } from '@fire-watch/contracts';
import { describe, expect, it } from 'vitest';

import type { Locale } from '../types.js';
import bg from './bg.js';
import en from './en.js';
import {
  CatalogCoverageError,
  MESSAGE_ARGUMENTS,
  SENTINELS,
  renderCatalog,
} from './catalog-render.js';
import type { Messages } from './messages.js';

const catalogs: readonly (readonly [Locale, Messages])[] = [
  ['bg', bg],
  ['en', en],
];

/* -------------------------------------------------------------------------- */
/* What voice each message speaks in                                          */
/* -------------------------------------------------------------------------- */

/**
 * The only catalog copy that relays someone else's statement rather than making our own:
 * the curated `officially_*` tier (GLOSSARY §3) and the §3b conflict template.
 *
 * Everything not listed here is linted as `own` — the strictest posture — so a message
 * added tomorrow is judged by the strictest rules until somebody argues otherwise in
 * writing. An exemption should have to be claimed; it should never be the default.
 */
const QUOTED_OFFICIAL_PATHS: readonly string[] = [
  'lifecycle.officiallyContained',
  'lifecycle.officiallyExtinguished',
  'status.officialThenRedetected',
];

// Only render these templates with the same complete attribution as the feed.
const RENDERED_QUOTE_WITH_PROVENANCE = {
  authority: 'ГДПБЗН',
  sourceUrl: 'https://www.mvr.bg/gdpbzn/statement',
  statementAt: '2026-09-21T14:30:00+03:00',
} as const;

function contextFor(path: string): NeverSendContext {
  return QUOTED_OFFICIAL_PATHS.includes(path)
    ? { voice: 'quoted-official', quotedSource: RENDERED_QUOTE_WITH_PROVENANCE }
    : { voice: 'own' };
}

/* -------------------------------------------------------------------------- */
/* The findings on record                                                     */
/* -------------------------------------------------------------------------- */

interface Finding {
  readonly locale: Locale;
  readonly path: string;
  readonly variant: number;
  readonly ruleId: AlertLintRuleId;
  readonly match: string | null;
}

function lintCatalog(locale: Locale, messages: Messages): readonly Finding[] {
  const findings: Finding[] = [];
  for (const message of renderCatalog(messages)) {
    for (const violation of lintAlertText(message.text, contextFor(message.path))) {
      findings.push({
        locale,
        path: message.path,
        variant: message.variant,
        ruleId: violation.ruleId,
        match: violation.match,
      });
    }
  }
  return findings;
}

/** Stable, readable form for diffing two sets of findings. */
function describeFinding(finding: Finding): string {
  return `${finding.locale} ${finding.path}#${String(finding.variant)} ${finding.ruleId} <${finding.match ?? 'missing'}>`;
}

/* -------------------------------------------------------------------------- */
/* The gate                                                                   */
/* -------------------------------------------------------------------------- */

describe('never-send lint over the UI catalogs', () => {
  it('has no findings in either language', () => {
    const actual = catalogs.flatMap(([locale, messages]) => lintCatalog(locale, messages));
    expect(actual.map(describeFinding).sort()).toStrictEqual([]);
  });

  it('reached every top-level key of the catalog', () => {
    // A gate over an empty or truncated list is the failure mode that looks greenest, so
    // the walk's reach is asserted rather than trusted: every key the catalog declares
    // must head at least one rendered path, and nothing may render to an empty string.
    for (const [, messages] of catalogs) {
      const rendered = renderCatalog(messages);
      const reached = new Set(rendered.map((message) => message.path.split(/[.[]/u)[0]));
      expect([...reached].sort()).toStrictEqual(Object.keys(messages).sort());
      expect(rendered.every((message) => message.text.length > 0)).toBe(true);
    }
  });
});

describe('what the findings are, and are not', () => {
  it.each(QUOTED_OFFICIAL_PATHS)('%s still fails without complete provenance', (path) => {
    for (const [, messages] of catalogs) {
      for (const message of renderCatalog(messages).filter((m) => m.path === path)) {
        for (const missing of [{ sourceUrl: null }, { statementAt: null }]) {
          expect(
            lintAlertText(message.text, {
              voice: 'quoted-official',
              quotedSource: { ...RENDERED_QUOTE_WITH_PROVENANCE, ...missing },
            }),
          ).toEqual(
            expect.arrayContaining([expect.objectContaining({ ruleId: 'own-voice-extinguished' })]),
          );
        }
      }
    }
  });

  it('the statusShort badges are clean in our own voice, because they are not a quote', () => {
    // The counterpart to the test above. `messages.ts` documents `statusShort` as own
    // voice and `event-list.tsx` renders it as a bare badge with nothing attributing it,
    // so no provenance field could rescue it: the exemption is for relayed statements, and
    // this is the product speaking. The 2026-10-30 copy review (C-NS) changed what the
    // badge says instead, so it must stay clean with no exemption at all.
    for (const [, messages] of catalogs) {
      for (const label of Object.values(messages.statusShort)) {
        const asQuote = lintAlertText(label, {
          voice: 'quoted-official',
          quotedSource: RENDERED_QUOTE_WITH_PROVENANCE,
        });
        const asOwnVoice = lintAlertText(label, { voice: 'own' });
        expect(asQuote.length).toBeLessThanOrEqual(asOwnVoice.length);
      }
    }
    const ownVoiceBadges = catalogs.flatMap(([, messages]) =>
      Object.values(messages.statusShort).flatMap((label) =>
        lintAlertText(label, { voice: 'own' }),
      ),
    );
    expect(ownVoiceBadges).toHaveLength(0);
  });
});

/* -------------------------------------------------------------------------- */
/* The coverage guarantee itself                                              */
/* -------------------------------------------------------------------------- */

describe('coverage is exhaustive by construction', () => {
  it('refuses to skip a template it has no arguments for', () => {
    // The whole guarantee in one assertion: unregistered copy is a failure, not a gap.
    const catalogWithNewMessage = {
      ...bg,
      somethingAddedTomorrow: (place: string) => `Пожар край ${place}`,
    } as unknown as Messages;
    expect(() => renderCatalog(catalogWithNewMessage)).toThrow(CatalogCoverageError);
  });

  it('refuses a leaf shape it cannot render', () => {
    const catalogWithOddLeaf = { ...bg, detectionCount: 7 } as unknown as Messages;
    expect(() => renderCatalog(catalogWithOddLeaf)).toThrow(CatalogCoverageError);
  });

  it('has no stale argument registrations', () => {
    // A renamed or deleted message must not leave an entry behind: a registry with a key
    // for copy that no longer exists reads as more complete than it is.
    const rendered = new Set(renderCatalog(bg).map((message) => message.path));
    for (const path of Object.keys(MESSAGE_ARGUMENTS)) {
      expect(rendered.has(path)).toBe(true);
    }
  });

  it('renders both catalogs to the same set of paths', () => {
    // If `en.ts` were missing a key the walk would simply not reach it, and this file
    // would be linting less than it claims to.
    const paths = (messages: Messages): readonly string[] =>
      [...new Set(renderCatalog(messages).map((message) => message.path))].sort();
    expect(paths(en)).toStrictEqual(paths(bg));
  });
});

describe('the sentinels cannot change what matches', () => {
  it.each(catalogs)('stands as its own word everywhere it appears (%s)', (_locale, messages) => {
    // A sentinel fused to neighbouring letters would move a Unicode word boundary, and a
    // rule that should have fired might not. Checked rather than assumed: every sentinel
    // occurrence must be bounded by a non-word character (or the string edge) on each
    // side, which is exactly the boundary the never-send patterns match on.
    const wordCharacter = /[\p{L}\p{N}_]/u;
    for (const message of renderCatalog(messages)) {
      for (const sentinel of SENTINELS) {
        let index = message.text.indexOf(sentinel);
        while (index !== -1) {
          // The string edge counts as a boundary, so an absent neighbour reads as ''.
          const before = message.text[index - 1] ?? '';
          const after = message.text[index + sentinel.length] ?? '';
          expect(
            !wordCharacter.test(before) && !wordCharacter.test(after),
            `${message.path} fuses ${sentinel} into surrounding copy`,
          ).toBe(true);
          index = message.text.indexOf(sentinel, index + sentinel.length);
        }
      }
    }
  });

  it('is a word no rule knows, in either voice', () => {
    // The other half of the argument: the sentinels are not themselves lintable copy, so
    // their presence can never manufacture a finding.
    const sentence = `${SENTINELS.join(' ')} ${String(285_714)}`;
    expect(lintAlertText(sentence, { voice: 'own' })).toStrictEqual([]);
  });
});
