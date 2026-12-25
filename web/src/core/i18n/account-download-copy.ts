/**
 * The account download in Settings (TASKS I1).
 *
 * Outside the `Messages` catalog, which every reader downloads before the map (CI-12). Import
 * it from one lazy page only: a module two pages share moves into the first download.
 * `account-copy.test.ts` lints it. Wording: docs/decisions/founder-2026-12-24/web.md.
 */

import type { Locale } from '../types.js';

export interface AccountDownloadCopy {
  readonly privacy: string;
  readonly button: string;
  readonly status: Readonly<
    Record<'idle' | 'waiting' | 'requested' | 'unavailable' | 'rate-limited' | 'failed', string>
  >;
}

export const ACCOUNT_DOWNLOAD_COPY: Readonly<Record<Locale, AccountDownloadCopy>> = {
  en: {
    privacy:
      'The JSON file can include private details such as your saved locations. Keep it on a trusted device.',
    button: 'Download my account data',
    status: {
      idle: '',
      waiting: 'Preparing your download…',
      requested: 'Download requested. Check your browser’s downloads.',
      unavailable: 'Account downloads are unavailable here.',
      'rate-limited': 'Too many download requests. Try again later.',
      failed: 'Could not download your data. Try again later.',
    },
  },
  bg: {
    privacy:
      'JSON файлът може да съдържа лични данни, например запазените ви места. Пазете го на устройство, на което имате доверие.',
    button: 'Изтегли данните от профила ми',
    status: {
      idle: '',
      waiting: 'Файлът се подготвя…',
      requested: 'Изтеглянето е заявено. Проверете изтеглените файлове в браузъра си.',
      unavailable: 'Изтеглянето на данни от профила не е достъпно тук.',
      'rate-limited': 'Твърде много заявки за изтегляне. Опитайте отново по-късно.',
      failed: 'Данните ви не можаха да бъдат изтеглени. Опитайте отново по-късно.',
    },
  },
};
