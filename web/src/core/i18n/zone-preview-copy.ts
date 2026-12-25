/**
 * Copy for the watch-zone editor (TASKS I2, I3), which today exists only in the local
 * preview build. Kept out of the catalog so a production build ships none of it.
 * Linted by `account-copy.test.ts`.
 */

import type { ChannelRequestResult } from '../auth/request-channel.js';
import type { Locale } from '../types.js';

export interface ZonePreviewCopy {
  readonly summary: string;
  readonly legend: string;
  readonly intro: string;
  readonly listFailed: string;
  readonly reload: string;
  readonly loading: string;
  readonly removeConfirm: (name: string) => string;
  readonly remove: string;
  readonly find: string;
  readonly searchFailed: string;
  readonly noMatches: string;
  readonly searching: string;
  readonly name: string;
  readonly rounding: string;
  readonly radius: (km: number) => string;
  readonly sensitivity: string;
  readonly confirmedOnly: string;
  readonly confirmedAndLikely: string;
  readonly save: string;
  readonly updating: string;
  readonly saved: string;
  readonly existingEvents: string;
  readonly noExistingEvents: string;
  readonly map: {
    readonly intro: string;
    readonly label: (km: number, here: string) => string;
    readonly noSettlement: string;
    readonly near: (place: string) => string;
    /** `direction` is one of `Messages.eventDetail.compass`. */
    readonly lies: (place: string, direction: string) => string;
    readonly offset: (place: string, steps: string) => string;
    readonly viewWidth: (km: number) => string;
    readonly movePin: string;
    readonly west: string;
    readonly north: string;
    readonly south: string;
    readonly east: string;
    readonly reset: (place: string) => string;
    readonly source: string;
  };
  readonly email: {
    readonly label: string;
    readonly note: string;
    readonly request: string;
    readonly results: Readonly<
      Record<Exclude<ChannelRequestResult, 'signed-out'> | 'working', string>
    >;
  };
}

export const ZONE_PREVIEW_COPY: Readonly<Record<Locale, ZonePreviewCopy>> = {
  en: {
    summary: 'Watch zones · local preview',
    legend: 'Local test zones',
    intro: 'Use a test account only. Saving a zone does not enable notifications.',
    listFailed: 'Could not confirm the zone list. Check it before making another change.',
    reload: 'Reload zones',
    loading: 'Loading zones…',
    removeConfirm: (name) => `Remove the watch zone “${name}” and cancel its pending alerts?`,
    remove: 'Remove',
    find: 'Find a settlement',
    searchFailed: 'Search unavailable. Focus the field to retry.',
    noMatches: 'No matches.',
    searching: 'Searching…',
    name: 'Zone name',
    rounding:
      'The centre is rounded to a grid of about 1 km before saving. Zones start at 2 km to allow for this.',
    radius: (km) => `Radius (${String(km)} km)`,
    sensitivity: 'Sensitivity',
    confirmedOnly: 'Confirmed fires',
    confirmedAndLikely: 'Confirmed and likely fires',
    save: 'Save zone',
    updating: 'Updating…',
    saved: 'Zone saved.',
    existingEvents: 'Already active events will not trigger a new-fire alert.',
    noExistingEvents: 'No existing events were listed.',
    map: {
      intro:
        'North is up. Tap to move the pin or use the buttons to step one grid cell. The circle shows the preview radius.',
      label: (km, here) => `Watch zone around the pin, radius ${String(km)} km. ${here}`,
      noSettlement: 'No settlement in view.',
      near: (place) => `Near ${place}.`,
      lies: (place, direction) => `${place} lies ${direction} of the pin.`,
      offset: (place, steps) => `Grid steps from ${place} · ${steps}.`,
      viewWidth: (km) => `View width ${String(km)} km.`,
      movePin: 'Move pin',
      west: 'West',
      north: 'North',
      south: 'South',
      east: 'East',
      reset: (place) => `Reset to ${place}`,
      source: 'Settlement data · GeoNames',
    },
    email: {
      label: 'Test email for alerts',
      note: 'Use an address you control. A new request replaces any earlier pending link for this address.',
      request: 'Request confirmation',
      results: {
        working: 'Requesting confirmation…',
        pending: 'Check your test inbox. This address remains inactive until you confirm the link.',
        confirmed: 'This address is already confirmed.',
        disabled: 'Email delivery is disabled on this server.',
        invalid: 'Enter a valid test email address.',
        limited: 'Too many requests. Wait before requesting another link.',
        failed: 'Could not verify the request. Check your test inbox before trying again.',
      },
    },
  },
  bg: {
    summary: 'Зони за наблюдение · локален преглед',
    legend: 'Локални тестови зони',
    intro: 'Използвайте само тестов профил. Запазването на зона не включва известия.',
    listFailed:
      'Списъкът със зони не можа да бъде потвърден. Проверете го, преди да правите друга промяна.',
    reload: 'Зареди зоните отново',
    loading: 'Зоните се зареждат…',
    removeConfirm: (name) =>
      `Да се премахне ли зоната „${name}“ и да се отменят ли чакащите ѝ известия?`,
    remove: 'Премахни',
    find: 'Намерете населено място',
    searchFailed: 'Търсенето не е достъпно. Влезте отново в полето за нов опит.',
    noMatches: 'Няма съвпадения.',
    searching: 'Търсене…',
    name: 'Име на зоната',
    rounding:
      'Преди запазване центърът се закръглява към мрежа от около 1 км. Затова най-малката зона е 2 км.',
    radius: (km) => `Радиус (${String(km)} км)`,
    sensitivity: 'Чувствителност',
    confirmedOnly: 'Потвърдени пожари',
    confirmedAndLikely: 'Потвърдени и вероятни пожари',
    save: 'Запази зоната',
    updating: 'Обновяване…',
    saved: 'Зоната е запазена.',
    existingEvents: 'Вече активните събития няма да предизвикат известие за нов пожар.',
    noExistingEvents: 'Няма изброени съществуващи събития.',
    map: {
      intro:
        'Север е нагоре. Докоснете, за да преместите маркера, или използвайте бутоните за стъпка от една клетка. Кръгът показва радиуса.',
      label: (km, here) => `Зона за наблюдение около маркера, радиус ${String(km)} км. ${here}`,
      noSettlement: 'В изгледа няма населено място.',
      near: (place) => `Близо до ${place}.`,
      lies: (place, direction) => `${place} е ${direction} от маркера.`,
      offset: (place, steps) => `Стъпки от ${place} · ${steps}.`,
      viewWidth: (km) => `Ширина на изгледа: ${String(km)} км.`,
      movePin: 'Преместване на маркера',
      west: 'Запад',
      north: 'Север',
      south: 'Юг',
      east: 'Изток',
      reset: (place) => `Върни към ${place}`,
      source: 'Данни за населените места · GeoNames',
    },
    email: {
      label: 'Тестов имейл за известия',
      note: 'Използвайте адрес, който е ваш. Новата заявка заменя предишната чакаща връзка за този адрес.',
      request: 'Поискай потвърждение',
      results: {
        working: 'Изпращане на заявката…',
        pending:
          'Проверете тестовата си поща. Адресът остава неактивен, докато не потвърдите връзката.',
        confirmed: 'Този адрес вече е потвърден.',
        disabled: 'Изпращането на имейли е изключено на този сървър.',
        invalid: 'Въведете валиден тестов имейл адрес.',
        limited: 'Твърде много заявки. Изчакайте, преди да поискате нова връзка.',
        failed:
          'Заявката не можа да бъде проверена. Вижте тестовата си поща, преди да опитате отново.',
      },
    },
  },
};
