import { useMemo } from 'preact/hooks';

import type { LatLon } from '../../core/search/coordinates.js';
import type { Place } from '../../core/search/gazetteer.js';
import { ZONE_PREVIEW_COPY } from '../../core/i18n/zone-preview-copy.js';
import { zoneCentre } from '../../core/watch-zones.js';
import { pinAt, zoneMap } from '../../core/zone-map.js';
import { useApp } from '../context.js';
import { gazetteer } from '../place-search-data.js';

interface Props {
  origin: Place;
  centre: LatLon;
  radiusKm: number;
  move: (point: LatLon) => void;
  busy: boolean;
}

const directions = [
  ['west', -1, 0],
  ['north', 0, -1],
  ['south', 0, 1],
  ['east', 1, 0],
] as const;

export function ZoneMap({ origin, centre, radiusKm, move, busy }: Props) {
  const { locale, messages } = useApp();
  const copy = ZONE_PREVIEW_COPY[locale].map;
  const { compass } = messages.eventDetail;
  const placeName = (place: Place) => (locale === 'bg' ? place.name : place.latin);
  const index = gazetteer.value;
  const places = useMemo(() => index?.places ?? [], [index]);
  const { half, points } = useMemo(
    () => zoneMap(centre, radiusKm, places),
    [centre, radiusKm, places],
  );
  const start = zoneCentre(origin);
  const east = Math.round((centre.lon - start.lon) * 100);
  const north = Math.round((centre.lat - start.lat) * 100);
  const offset = [
    east && Math.abs(east) + ' ' + (east > 0 ? compass.E : compass.W),
    north && Math.abs(north) + ' ' + (north > 0 ? compass.N : compass.S),
  ]
    .filter(Boolean)
    .join(', ');
  const nearest = points[0];
  const here =
    nearest === undefined
      ? copy.noSettlement
      : nearest.distance < 1
        ? copy.near(placeName(nearest.place))
        : copy.lies(placeName(nearest.place), compass[nearest.direction]);
  const unit = half / 100;
  const labels: typeof points = [];
  for (const point of points) {
    const fits = Math.abs(point.x) < half * 0.86 && Math.abs(point.y) < half * 0.86;
    if (
      fits &&
      point.distance > unit * 18 &&
      labels.every((other) => Math.hypot(other.x - point.x, other.y - point.y) > unit * 24)
    )
      labels.push(point);
    if (labels.length === 4) break;
  }
  return (
    <div class="zone-map">
      <p>{copy.intro}</p>
      <svg
        role="img"
        aria-label={copy.label(radiusKm, here)}
        viewBox={[-half, -half, 2 * half, 2 * half].join(' ')}
        width="100%"
        style={{ display: 'block', maxWidth: '24rem', cursor: 'crosshair' }}
        onClick={(event) => {
          if (busy) return;
          const svg = event.currentTarget;
          const matrix = svg.getScreenCTM();
          if (!matrix) return;
          const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
            matrix.inverse(),
          );
          move(pinAt(centre, point.x, point.y));
        }}
      >
        <rect
          x={-half}
          y={-half}
          width={2 * half}
          height={2 * half}
          fill="var(--color-bg-raised)"
        />
        {[-1, 0, 1].map((n) => (
          <path
            key={n}
            d={`M${(n * half) / 2} ${-half}v${2 * half}M${-half} ${(n * half) / 2}h${2 * half}`}
            stroke="var(--color-border)"
            stroke-width={unit}
          />
        ))}
        <circle
          class="zone-radius"
          r={radiusKm}
          fill="var(--color-link)"
          fill-opacity="0.12"
          stroke="var(--color-link)"
          stroke-width={unit * 1.6}
        />
        {points.map(({ x, y, place }, i) => (
          <circle key={i} cx={x} cy={y} r={unit * 1.8} fill="currentColor">
            <title>{placeName(place)}</title>
          </circle>
        ))}
        {labels.map(({ x, y }, i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={unit * 10} fill="var(--color-text)" />
            <text
              x={x}
              y={y + unit * 5}
              text-anchor="middle"
              fill="var(--color-bg)"
              font-size={unit * 14}
            >
              {i + 1}
            </text>
          </g>
        ))}
        <path
          d="M0 0C-2 -3 -7 -8 -7 -12a7 7 0 1 1 14 0C7 -8 2 -3 0 0Z"
          transform={'scale(' + unit + ')'}
          fill="var(--color-link)"
          stroke="var(--color-bg)"
          stroke-width="1.5"
        />
        <circle cy={-12 * unit} r={unit * 2.6} fill="var(--color-bg)" />
      </svg>
      <p role="status">
        {offset ? copy.offset(placeName(origin), offset) + ' ' : ''}
        {here} {copy.viewWidth(2 * half)}
      </p>
      <div
        role="group"
        aria-label={copy.movePin}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}
      >
        {directions.map(([label, dx, dy]) => (
          <button
            type="button"
            class="button-secondary"
            key={label}
            onClick={() =>
              move(zoneCentre({ lat: centre.lat - dy / 100, lon: centre.lon + dx / 100 }))
            }
          >
            {copy[label]}
          </button>
        ))}
        <button type="button" class="button-secondary" onClick={() => move(start)}>
          {copy.reset(placeName(origin))}
        </button>
      </div>
      <ol>
        {labels.map(({ place, direction }, i) => (
          <li key={i}>
            {placeName(place)} ({compass[direction]})
          </li>
        ))}
      </ol>
      <a href="/credits">{copy.source}</a>
    </div>
  );
}
