/**
 * The schema version of every JSON document the API serves to the web client (ADR-006).
 *
 * The server's builders write these constants and the web's parsers compare against them,
 * so neither side spells a version as a number. A bump here does not compile until both
 * sides restate it: `web/src/core/wire-versions.ts` pins the versions the web's parsers
 * read, and `server/src/core/wire-versions.test.ts` pins the ones the builders write.
 *
 * Bump a version when a reader of the old shape would misread the new one. An added
 * optional member is not a bump (ADR-003 A1.3). Versions of *stored* documents stay with
 * the server modules that own the store: a storage change is not a wire change.
 */

import type { CEMS_OVERLAY_SCHEMA_VERSION } from './cems.js';
import type { OUTLINE_SERIES_SCHEMA_VERSION } from './outline-series.js';

/**
 * Bumped only with a change the web parser would reject; folded into every ETag.
 *
 * History: 1 — first wire shape (E1). 2 — `properties.uuid` removed (2026-09-26): it was a
 * byte-for-byte duplicate of the public id, kept only because the web store keyed on it.
 * A v1 parser requires `uuid`, so a v1 bundle would reject a v2 body; the bump moves the
 * ETag so no cache can validate a v1 representation against a v2 client or vice versa.
 *
 * Not bumped for `properties.source_ids` (2026-09-30, Track F): the member is additive and
 * every v2 parser ignores properties it does not read, so no deployed bundle rejects the
 * new body. The one cost is a cache still holding a pre-`source_ids` body under the same
 * `"v2-<max_seq>"` tag — it revalidates until the next `seq` moves, and meanwhile the web
 * counts those events as "sources not reported", which is the fail-open it was built for.
 * A bump would have bought nothing but a cold cache on every tier.
 *
 * Not bumped for `properties.static_source_verdict` (2026-10-02, TASKS F16) either, for
 * the same reason (ADR-003 A1.3): additive, and an older body without it reads as "not
 * reported", which leaves the client on its own bundled-mask caveat.
 */
export const SNAPSHOT_SCHEMA_VERSION = 2;
export const EVENT_DETECTIONS_SCHEMA_VERSION = 1;
export const EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION = 1;
export const FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION = 1;
export const FWI_FORECAST_SCHEMA_VERSION = 1;
export const HISTORY_SCHEMA_VERSION = 1;
export const LIGHTNING_OVERLAY_SCHEMA_VERSION = 1;
export const METEOALARM_OVERLAY_SCHEMA_VERSION = 1;
export const PASSES_SCHEMA_VERSION = 1;
export const SWATHS_SCHEMA_VERSION = 1;
export const WIND_OVERLAY_SCHEMA_VERSION = 1;

/** Every wire version by document, so a side can pin all of them with one `satisfies`. */
export interface WireSchemaVersions {
  readonly cemsOverlay: typeof CEMS_OVERLAY_SCHEMA_VERSION;
  readonly eventDetections: typeof EVENT_DETECTIONS_SCHEMA_VERSION;
  readonly eventLightningContext: typeof EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION;
  readonly fireOutlineOverlay: typeof FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION;
  readonly fwiForecast: typeof FWI_FORECAST_SCHEMA_VERSION;
  readonly history: typeof HISTORY_SCHEMA_VERSION;
  readonly lightningOverlay: typeof LIGHTNING_OVERLAY_SCHEMA_VERSION;
  readonly meteoalarmOverlay: typeof METEOALARM_OVERLAY_SCHEMA_VERSION;
  readonly outlineSeries: typeof OUTLINE_SERIES_SCHEMA_VERSION;
  readonly passes: typeof PASSES_SCHEMA_VERSION;
  readonly snapshot: typeof SNAPSHOT_SCHEMA_VERSION;
  readonly swaths: typeof SWATHS_SCHEMA_VERSION;
  readonly windOverlay: typeof WIND_OVERLAY_SCHEMA_VERSION;
}
