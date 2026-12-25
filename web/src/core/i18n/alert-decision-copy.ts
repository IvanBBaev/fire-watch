/**
 * Why an alert was or was not sent (TASKS H7), for the panel on an event page.
 *
 * Outside the `Messages` catalog, which every reader downloads before the map (CI-12). Import
 * it from one lazy page only: a module two pages share moves into the first download.
 * `account-copy.test.ts` lints it. Wording: docs/decisions/founder-2026-12-24/web.md.
 */

import type { ExplanationCode } from '@fire-watch/contracts';

import type { Locale } from '../types.js';

export interface AlertDecisionCopy {
  readonly title: string;
  readonly codes: Readonly<Record<ExplanationCode | 'not_evaluated', string>>;
  readonly loadFailed: string;
  readonly retry: string;
  readonly checking: string;
  readonly passZoneCreation: string;
  readonly passEvaluation: string;
  /** Follows a time in the Sofia zone. */
  readonly sofiaTime: string;
  /** A send decision never proves delivery. */
  readonly notDelivery: string;
  readonly noZones: string;
  readonly zoneLabel: string;
  readonly zonePlaceholder: string;
}

export const ALERT_DECISION_COPY: Readonly<Record<Locale, AlertDecisionCopy>> = {
  en: {
    title: 'Why did I get an alert or miss one?',
    codes: {
      sent_first_alert: 'The event met the criteria for a first alert in this zone.',
      sent_ladder_step: 'The event crossed a new escalation threshold for this zone.',
      deferred_digest_floor:
        'The alert rate limit was reached. This update was deferred to a digest.',
      deferred_suppression_window:
        'Another alert was too recent. This update was deferred to a digest.',
      deferred_stale_trigger:
        'The observation was too old for an immediate alert. It was deferred to a digest.',
      deferred_quiet_hours: 'Quiet hours deferred this alert to a digest.',
      seeded_pre_existing_event:
        'This event was already active when you added the zone. It was included for a digest instead of a new alert.',
      suppressed_quarantined_batch: 'The source data was held for quality checks.',
      suppressed_invalidated: 'The event was invalidated before the alert decision.',
      suppressed_geo_only:
        'Only geostationary satellite observations were available. They did not qualify on their own.',
      suppressed_insufficient_persistence:
        'There were too few repeat observations to trigger an alert.',
      suppressed_below_zone_threshold: 'The event did not reach your zone’s sensitivity threshold.',
      suppressed_cooldown: 'A previous alert for this event was still within the waiting period.',
      suppressed_pre_existing_event: 'This event was already active when you added the zone.',
      suppressed_no_new_ladder_step: 'The event had not crossed another escalation threshold.',
      suppressed_nearer_zone: 'A closer watch zone was selected for this event.',
      not_evaluated:
        'There is no recorded decision for this zone and event. This does not rule out a fire.',
    },
    loadFailed: 'Could not load this information.',
    retry: 'Try again',
    checking: 'Checking…',
    passZoneCreation: 'Zone creation',
    passEvaluation: 'Alert evaluation',
    sofiaTime: '(Sofia)',
    notDelivery: 'This decision does not confirm delivery to your device.',
    noZones: 'You have no active watch zones.',
    zoneLabel: 'Watch zone',
    zonePlaceholder: 'Select a zone',
  },
  bg: {
    title: 'Защо получих или не получих известие?',
    codes: {
      sent_first_alert: 'Събитието отговори на условията за първо известие в тази зона.',
      sent_ladder_step: 'Събитието премина следващия праг за известяване в тази зона.',
      deferred_digest_floor:
        'Достигнат беше лимитът за известия. Промяната е оставена за обобщението.',
      deferred_suppression_window:
        'Скоро преди това имаше друго известие. Промяната е оставена за обобщението.',
      deferred_stale_trigger:
        'Наблюдението беше твърде старо за незабавно известие. Оставено е за обобщението.',
      deferred_quiet_hours: 'Заради тихите часове известието е оставено за обобщението.',
      seeded_pre_existing_event:
        'Събитието вече беше активно, когато добавихте зоната. Включено е за обобщението, а не като ново известие.',
      suppressed_quarantined_batch:
        'Данните от източника бяха задържани за проверка на качеството.',
      suppressed_invalidated:
        'Събитието беше отпаднало като невалидно преди решението за известие.',
      suppressed_geo_only:
        'Имаше наблюдения само от геостационарен спътник. Сами по себе си те не стигат за известие.',
      suppressed_insufficient_persistence: 'Повторните наблюдения бяха твърде малко за известие.',
      suppressed_below_zone_threshold:
        'Събитието не достигна прага на чувствителност на вашата зона.',
      suppressed_cooldown:
        'Периодът на изчакване след предишното известие за това събитие още не беше изтекъл.',
      suppressed_pre_existing_event: 'Събитието вече беше активно, когато добавихте зоната.',
      suppressed_no_new_ladder_step: 'Събитието не беше преминало следващ праг за известяване.',
      suppressed_nearer_zone: 'За това събитие беше избрана по-близка зона за наблюдение.',
      not_evaluated: 'Няма записано решение за тази зона и това събитие. Това не изключва пожар.',
    },
    loadFailed: 'Тази информация не се зареди.',
    retry: 'Опитайте отново',
    checking: 'Проверка…',
    passZoneCreation: 'При създаване на зоната',
    passEvaluation: 'При преценка за известие',
    sofiaTime: '(София)',
    notDelivery: 'Това решение не потвърждава, че известието е стигнало до устройството ви.',
    noZones: 'Нямате активни зони за наблюдение.',
    zoneLabel: 'Зона за наблюдение',
    zonePlaceholder: 'Изберете зона',
  },
};
