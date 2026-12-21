import { useEffect, useRef, useState } from 'preact/hooks';

import { ZoneSessionExpired, zoneChoices, type ZoneChoice } from '../../core/alert-explanation.js';
import { oblastName } from '../../core/filter/oblasts.js';
import { EmailChannel } from './email-channel.js';
import { ZoneMap } from './zone-map.js';
import type { LatLon } from '../../core/search/coordinates.js';
import type { Place } from '../../core/search/gazetteer.js';
import { removeZone, saveZone, zoneCentre, type ZoneDraft } from '../../core/watch-zones.js';
import { noteSession } from '../auth.js';
import { eventPath } from '../logic/event-resolution.js';
import { gazetteer, gazetteerState, loadGazetteer } from '../place-search-data.js';

function ZoneEditor() {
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
        Could not confirm the zone list. Check it before making another change.{' '}
        <button class="button-secondary" type="button" onClick={reload}>
          Reload zones
        </button>
      </p>
    );
  if (!zones) return <p role="status">Loading zones…</p>;
  const matches = gazetteer.value?.search(query.trim(), 5) ?? [];
  return (
    <fieldset disabled={busy} class="auth-form settings-group">
      <legend>Local test zones</legend>
      <p>Use a test account only. Saving a zone does not enable notifications.</p>
      <ul>
        {zones.map((zone) => (
          <li key={zone.id}>
            <bdi>{zone.name}</bdi>{' '}
            <button
              type="button"
              class="button-secondary"
              onClick={() => {
                if (
                  !window.confirm(
                    'Remove the watch zone “' + zone.name + '” and cancel its pending alerts?',
                  )
                )
                  return;
                void run(async (signal) => {
                  await removeZone(zone.id, signal);
                  return () => {
                    setZones(zones.filter((item) => item.id !== zone.id));
                    setEvents(null);
                  };
                });
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <label>
        Find a settlement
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
                ? 'Search unavailable. Focus the field to retry.'
                : gazetteerState.value === 'ready'
                  ? 'No matches.'
                  : 'Searching…'}
            </p>
          )}
          {matches.map((item) => (
            <button
              type="button"
              class="button-secondary"
              onClick={() => {
                select(item);
                move(zoneCentre(item));
                search(item.latin);
                rename(item.latin);
                setEvents(null);
              }}
            >
              {item.latin}
              {item.oblast === null ? '' : ', ' + oblastName(item.oblast, 'en')}
            </button>
          ))}
        </div>
      )}
      {place && pin && (
        <>
          <label>
            Zone name
            <input
              maxLength={100}
              autoComplete="off"
              value={name}
              onInput={(event) => rename(event.currentTarget.value)}
            />
          </label>
          <p>
            The centre is rounded to a grid of about 1 km before saving. Zones start at 2 km to
            allow for this.
          </p>
          <label>
            Radius ({radiusKm} km)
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
            Sensitivity
            <select
              value={sensitivity}
              onChange={(event) =>
                setSensitivity(event.currentTarget.value === 'likely' ? 'likely' : 'confirmed')
              }
            >
              <option value="confirmed">Confirmed fires</option>
              <option value="likely">Confirmed and likely fires</option>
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
            Save zone
          </button>
        </>
      )}
      <div role="status">
        {busy
          ? 'Updating…'
          : events !== null && (
              <>
                <p>
                  Zone saved.{' '}
                  {events.length
                    ? 'Already active events will not trigger a new-fire alert.'
                    : 'No existing events were listed.'}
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
  const [open, setOpen] = useState(false);
  return (
    <details
      class="filter-advanced"
      lang="en"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Watch zones · local preview</summary>
      {open && (
        <>
          <ZoneEditor />
          <EmailChannel />
        </>
      )}
    </details>
  );
}
