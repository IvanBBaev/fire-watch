/**
 * Place search — an ARIA 1.2 combobox over settlements (Bulgarian or Latin, any common
 * romanisation) and typed coordinates (decimal, Bulgarian decimal comma, or DMS).
 *
 * Choosing a result flies the map through the same camera path as the map's own controls
 * (`camera-request.ts`), so a search made before the map chunk has loaded opens the map
 * there instead of animating away from somewhere else. Nothing leaves the browser: the
 * gazetteer is a same-origin asset, and the query is matched locally.
 */

import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import type { LatLon } from '../core/search/coordinates.js';
import { parseCoordinates } from '../core/search/coordinates.js';
import type { Place } from '../core/search/gazetteer.js';
import { COORDINATE_ZOOM, MIN_QUERY_LENGTH, zoomForPlace } from '../core/search/search-view.js';
import { oblastName } from '../core/filter/oblasts.js';
import { requestCamera } from './camera-request.js';
import { useApp } from './context.js';
import { gazetteer, gazetteerState, loadGazetteer } from './place-search-data.js';

const LISTBOX_ID = 'place-search-results';
const RESULT_LIMIT = 8;

type Option =
  | { readonly kind: 'coordinates'; readonly point: LatLon }
  | { readonly kind: 'place'; readonly place: Place };

// Even both spellings and the oblast can coincide (e.g. two Iskars in Pleven).
// Only add coordinates when the visible suggestions would otherwise look alike.
function needsCoordinates(place: Place, options: readonly Option[]): boolean {
  return options.some(
    (other) =>
      other.kind === 'place' &&
      other.place !== place &&
      other.place.name === place.name &&
      other.place.latin === place.latin &&
      other.place.oblast === place.oblast,
  );
}

export function formatLatLon(point: LatLon): string {
  return `${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}`;
}

export function PlaceSearch() {
  const { messages, locale } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const index = gazetteer.value;
  const state = gazetteerState.value;

  const trimmed = query.trim();
  const point = parseCoordinates(trimmed);
  const options: Option[] = [];
  if (point !== null) options.push({ kind: 'coordinates', point });
  else if (index !== null) {
    for (const place of index.search(trimmed, RESULT_LIMIT)) options.push({ kind: 'place', place });
  }
  const asked = trimmed.length >= MIN_QUERY_LENGTH;
  const expanded = open && options.length > 0;

  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    // aria-activedescendant keeps focus on the input. The browser does not
    // scroll that virtual focus into the list's visible area on its own.
    if (!expanded || list.current === null) return;
    if (active < 0) list.current.scrollTop = 0;
    else list.current.children[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, expanded, trimmed]);

  const status = !asked
    ? ''
    : options.length > 0
      ? messages.search.resultCount(options.length)
      : point === null && state === 'loading'
        ? messages.search.loading
        : point === null && state === 'failed'
          ? messages.search.failed
          : messages.search.noResults;

  const choose = (option: Option): void => {
    if (option.kind === 'coordinates') {
      requestCamera({ ...option.point, zoom: COORDINATE_ZOOM });
    } else {
      const { place } = option;
      requestCamera({ lat: place.lat, lon: place.lon, zoom: zoomForPlace(place) });
      setQuery(locale === 'bg' ? place.name : place.latin);
    }
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' && options.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % options.length);
    } else if (event.key === 'ArrowUp' && options.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (event.key === 'Enter' && expanded) {
      const option = options[active] ?? options[0];
      if (option !== undefined) {
        event.preventDefault();
        choose(option);
      }
    } else if (event.key === 'Escape') {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      } else if (query !== '') {
        event.preventDefault();
        setQuery('');
      }
    }
  };

  return (
    <div class="place-search">
      <label class="filter-label" for="place-search-input">
        {messages.search.label}
      </label>
      <input
        id="place-search-input"
        class="place-search-input"
        type="search"
        role="combobox"
        autocomplete="off"
        spellcheck={false}
        enterKeyHint="search"
        placeholder={messages.search.placeholder}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={LISTBOX_ID}
        aria-activedescendant={expanded && active >= 0 ? `${LISTBOX_ID}-${active}` : undefined}
        value={query}
        onFocus={() => {
          // A retry can supply matches for the text already in the field.
          // Keep completed searches and coordinate selections closed on refocus.
          if (asked && point === null && index === null) setOpen(true);
          void loadGazetteer();
        }}
        onInput={(event) => {
          setQuery(event.currentTarget.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
      />
      <ul ref={list} id={LISTBOX_ID} class="place-search-results" role="listbox" hidden={!expanded}>
        {expanded &&
          options.map((option, i) => (
            <li
              key={option.kind === 'place' ? `${option.place.name}-${i}` : 'coordinates'}
              id={`${LISTBOX_ID}-${i}`}
              role="option"
              aria-selected={i === active}
              class={`place-search-option${i === active ? ' active' : ''}`}
              // Keep input focus through the press, then accept pointer or assistive clicks.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
            >
              {option.kind === 'coordinates' ? (
                <span class="place-search-name">
                  {messages.search.goToCoordinates(formatLatLon(option.point))}
                </span>
              ) : (
                <>
                  <span class="place-search-name">
                    {locale === 'bg' ? option.place.name : option.place.latin}
                  </span>
                  <span class="place-search-detail">
                    {[
                      locale === 'bg' ? option.place.latin : option.place.name,
                      option.place.oblast === null ? null : oblastName(option.place.oblast, locale),
                      needsCoordinates(option.place, options) ? formatLatLon(option.place) : null,
                    ]
                      .filter((part) => part !== null)
                      .join(' · ')}
                  </span>
                </>
              )}
            </li>
          ))}
      </ul>
      <p class="place-search-status" role="status" aria-hidden={!open && options.length > 0}>
        {status}
      </p>
    </div>
  );
}
