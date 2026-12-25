/**
 * The email-channel confirmation mail, as copy (TASKS I3). Bilingual, Bulgarian first, for the
 * reason `../auth/sign-in-mail-copy.ts` gives: the request carries no locale. Wording:
 * docs/decisions/founder-2026-12-24/web.md, I3-copy.
 *
 * Linted before the link goes in, so neither the lint nor its error ever holds the token.
 */

import { lintAlertText, NeverSendError } from '@fire-watch/contracts';

import { PRODUCT_NAME } from '../snapshot/snapshot-builder.js';

export interface ConfirmationMailInput {
  /** The full link, token included. Never linted, never quoted in an error. */
  readonly link: string;
  readonly expiresAt: Date;
}

const SUBJECT = [
  `${PRODUCT_NAME}: потвърдете известията по имейл`,
  `${PRODUCT_NAME}: confirm email alerts`,
].join(' / ');

/** `2026-12-25 14:30 UTC`: the reader's time zone is unknown, so the zone is written out. */
function utcMinute(date: Date): string {
  return date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

export function renderConfirmationMail(input: ConfirmationMailInput): {
  readonly subject: string;
  readonly text: string;
} {
  const expires = utcMinute(input.expiresAt);
  const bg = [
    `Някой поиска известия от ${PRODUCT_NAME} на този адрес.`,
    'Ако сте вие, отворете връзката и изберете „Потвърди“, за да включите известията по имейл.',
    'Ако не сте поискали известия, не правете нищо.',
    `Връзката работи веднъж и изтича на ${expires}.`,
  ].join('\n\n');
  const en = [
    `Someone requested ${PRODUCT_NAME} alerts at this address.`,
    'If this was you, open the link and choose Confirm to enable email alerts.',
    'If you did not request alerts, ignore this message.',
    `This single-use link expires at ${expires}.`,
  ].join('\n\n');
  const violations = [SUBJECT, bg, en].flatMap((text) => lintAlertText(text, { voice: 'own' }));
  if (violations.length > 0) throw new NeverSendError(violations);
  return { subject: SUBJECT, text: [bg, en, input.link].join('\n\n———\n\n') };
}
