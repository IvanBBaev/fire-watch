import { useEffect, useRef, useState } from 'preact/hooks';

import { ZoneSessionExpired, zoneChoices, type ZoneChoice } from '../../core/alert-explanation.js';
import { oblastName } from '../../core/filter/oblasts.js';
import { ZONE_PREVIEW_COPY } from '../../core/i18n/zone-preview-copy.js';
import { EmailChannel } from './email-channel.js';
import { ZoneMap } from './zone-map.js';
import type { LatLon } from '../../core/search/coordinates.js';
import type { Place } from '../../core/search/gazetteer.js';
import { removeZone, saveZone, zoneCentre, type ZoneDraft } from '../../core/watch-zones.js';
import { noteSession } from '../auth.js';
import { useApp } from '../context.js';
import { eventPath } from '../logic/event-resolution.js';
import { gazetteer, gazetteerState, loadGazetteer } from '../place-search-data.js';

function ZoneEditor() {
  const { locale } = useApp();
  const copy = ZONE_PREVIEW_COPY[locale];
  const placeName = (item: Place) => (locale === 'bg' ? item.name : item.latin);
  const [zones, setZones] = useState<ZoneChoice[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, search] = useState('');
  const [place, select] = useState<Place | null>(null);
  const [pin, move] = useState<LatLon | null>(null);
  const [name, rename] = useState('');
  const [radiusKm, radius] = useState(10);
  const [sensitivity, setSensitivity] = useState<ZoneDraft['sensitivity']>('confirmed');
  const [events, setEvents] = useState<string[] | null>(null);
  const current = useRef<AbortController | null>(null);
  const run = async (action: (signal: AbortSignal) => Promise<() => void>) => {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setFailed(false);
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const apply = await action(controller.signal);
      if (controller.signal.aborted) throw new Error('Cancelled');
      apply();
    } catch (error) {
      if (current.current === controller) {
        if (error instanceof ZoneSessionExpired && !controller.signal.aborted) {
          noteSession('signed-out');
          return;
        }
        setFailed(true);
        setZones(null);
        setEvents(null);
        select(null);
        move(null);
        search('');
        rename('');
      }
    } finally {
      window.clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  };
  const reload = () =>
    void run(async (signal) => {
      const list = await zoneChoices(signal);
      return () => setZones(list);
    });
  useEffect(() => {
    reload();
    return () => {
      current.current?.abort();
      current.current = null;
    };
  }, []);
  if (failed)
    return (
      <p role="status">
        {copy.listFailed}{' '}
        <button class="button-secondary" type="button" onClick={reload}>
          {copy.reload}
        </button>
      </p>
    );
  if (!zones) return <p role="status">{copy.loading}</p>;
  const matches = gazetteer.value?.search(query.trim(), 5) ?? [];
  return (
    <fieldset disabled={busy} class="auth-form settings-group">
      <legend>{copy.legend}</legend>
      <p>{copy.intro}</p>
      <ul>
        {zones.map((zone) => (
          <li key={zone.id}>
            <bdi>{zone.name}</bdi>{' '}
            <button
              type="button"
              class="button-secondary"
              onClick={() => {
                if (!window.confirm(copy.removeConfirm(zone.name))) return;
                void run(async (signal) => {
                  await removeZone(zone.id, signal);
                  return () => {
                    setZones(zones.filter((item) => item.id !== zone.id));
                    setEvents(null);
                  };
                });
              }}
            >
              {copy.remove}
            </button>
          </li>
        ))}
      </ul>
      <label>
        {copy.find}
        <input
          type="search"
          autoComplete="off"
          value={query}
          onFocus={() => void loadGazetteer()}
          onInput={(event) => {
            search(event.currentTarget.value);
            select(null);
            move(null);
            rename('');
          }}
        />
      </label>
      {!place && query.trim().length >= 2 && (
        <div>
          {matches.length === 0 && (
            <p role="status">
              {gazetteerState.value === 'failed'
                ? copy.searchFailed
                : gazetteerState.value === 'ready'
                  ? copy.noMatches
                  : copy.searching}
            </p>
          )}
          {matches.map((item) => (
            <button
              type="button"
              class="button-secondary"
              onClick={() => {
                select(item);
                move(zoneCentre(item));
                search(placeName(item));
                rename(placeName(item));
                setEvents(null);
              }}
            >
              {placeName(item)}
              {item.oblast === null ? '' : ', ' + oblastName(item.oblast, locale)}
            </button>
          ))}
        </div>
      )}
      {place && pin && (
        <>
          <label>
            {copy.name}
            <input
              maxLength={100}
              autoComplete="off"
              value={name}
              onInput={(event) => rename(event.currentTarget.value)}
            />
          </label>
          <p>{copy.rounding}</p>
          <label>
            {copy.radius(radiusKm)}
            <input
              type="range"
              min={2}
              max={30}
              step={1}
              value={radiusKm}
              onInput={(event) => radius(event.currentTarget.valueAsNumber)}
            />
          </label>
          <ZoneMap origin={place} centre={pin} radiusKm={radiusKm} move={move} busy={busy} />
          <label>
            {copy.sensitivity}
            <select
              value={sensitivity}
              onChange={(event) =>
                setSensitivity(event.currentTarget.value === 'likely' ? 'likely' : 'confirmed')
              }
            >
              <option value="confirmed">{copy.confirmedOnly}</option>
              <option value="likely">{copy.confirmedAndLikely}</option>
            </select>
          </label>
          <button
            type="button"
            class="button-primary"
            disabled={!name.trim()}
            onClick={() =>
              void run(async (signal) => {
                const created = await saveZone({ place: pin, name, radiusKm, sensitivity }, signal);
                return () => {
                  setZones([...zones, created.zone]);
                  select(null);
                  move(null);
                  search('');
                  rename('');
                  setEvents(created.events);
                };
              })
            }
          >
            {copy.save}
          </button>
        </>
      )}
      <div role="status">
        {busy
          ? copy.updating
          : events !== null && (
              <>
                <p>
                  {copy.saved} {events.length ? copy.existingEvents : copy.noExistingEvents}
                </p>
                {events.map((id) => (
                  <p key={id}>
                    <a href={eventPath(id)}>{id}</a>
                  </p>
                ))}
              </>
            )}
      </div>
    </fieldset>
  );
}

export function WatchZones() {
  const copy = ZONE_PREVIEW_COPY[useApp().locale];
  const [open, setOpen] = useState(false);
  return (
    <details class="filter-advanced" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{copy.summary}</summary>
      {open && (
        <>
          <ZoneEditor />
          <EmailChannel />
        </>
      )}
    </details>
  );
}
