/**
 * The email confirmation page (TASKS I3).
 *
 * Outside the `Messages` catalog, which every reader downloads before the map (CI-12). Import
 * it from one lazy page only: a module two pages share moves into the first download.
 * `account-copy.test.ts` lints it. Wording: docs/decisions/founder-2026-12-24/web.md.
 */

import type { ConfirmationResult } from '../auth/confirm-email.js';
import type { Locale } from '../types.js';

export interface ConfirmEmailCopy {
  readonly title: string;
  readonly intro: string;
  readonly confirm: string;
  readonly results: Readonly<Record<ConfirmationResult | 'working', string>>;
}

export const CONFIRM_EMAIL_COPY: Readonly<Record<Locale, ConfirmEmailCopy>> = {
  en: {
    title: 'Confirm email alerts',
    intro:
      'Only confirm if you asked Fire Watch to send alerts to this email address. Otherwise close this page.',
    confirm: 'Confirm',
    results: {
      working: 'Confirming…',
      confirmed: 'Email alerts confirmed. This does not sign you in.',
      expired: 'This link has expired. Request a new confirmation email.',
      used: 'This link was already used.',
      replaced: 'Use the newest confirmation email.',
      removed: 'This alert channel was removed.',
      invalid: 'This confirmation link is invalid.',
      unavailable: 'Email confirmation is unavailable here.',
      failed: 'Could not verify the result. Check your alert settings before trying again.',
    },
  },
  bg: {
    title: 'Потвърдете известията по имейл',
    intro:
      'Потвърдете само ако вие сте поискали Fire Watch да изпраща известия на този имейл адрес. Ако не сте, затворете страницата.',
    confirm: 'Потвърди',
    results: {
      working: 'Потвърждаване…',
      confirmed: 'Известията по имейл са потвърдени. Това не е вход в профила ви.',
      expired: 'Тази връзка е изтекла. Поискайте нов имейл за потвърждение.',
      used: 'Тази връзка вече е използвана.',
      replaced: 'Използвайте най-новия имейл за потвърждение.',
      removed: 'Този канал за известия е премахнат.',
      invalid: 'Тази връзка за потвърждение не е валидна.',
      unavailable: 'Потвърждаването по имейл не е достъпно тук.',
      failed:
        'Резултатът не можа да бъде проверен. Вижте настройките си за известия, преди да опитате отново.',
    },
  },
};
