import {
  CEMS_OVERLAY_SCHEMA_VERSION,
  EVENT_DETECTIONS_SCHEMA_VERSION,
  EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION,
  FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION,
  FWI_FORECAST_SCHEMA_VERSION,
  HISTORY_SCHEMA_VERSION,
  LIGHTNING_OVERLAY_SCHEMA_VERSION,
  METEOALARM_OVERLAY_SCHEMA_VERSION,
  OUTLINE_SERIES_SCHEMA_VERSION,
  PASSES_SCHEMA_VERSION,
  SNAPSHOT_SCHEMA_VERSION,
  SWATHS_SCHEMA_VERSION,
  WIND_OVERLAY_SCHEMA_VERSION,
  type WireSchemaVersions,
} from '@fire-watch/contracts';
import { describe, expect, it } from 'vitest';

/**
 * What the builders write today, restated. The web pins the same table against its
 * parsers (`web/src/core/wire-versions.ts`); a bump fails the typecheck on both sides
 * until each has been reviewed (ADR-006).
 */
const BUILT_WIRE_VERSIONS = {
  cemsOverlay: 1,
  eventDetections: 1,
  eventLightningContext: 1,
  fireOutlineOverlay: 1,
  fwiForecast: 1,
  history: 1,
  lightningOverlay: 1,
  meteoalarmOverlay: 1,
  outlineSeries: 1,
  passes: 1,
  snapshot: 2,
  swaths: 1,
  windOverlay: 1,
} as const satisfies WireSchemaVersions;

describe('wire versions', () => {
  it('are the ones the builders were written for', () => {
    expect({
      cemsOverlay: CEMS_OVERLAY_SCHEMA_VERSION,
      eventDetections: EVENT_DETECTIONS_SCHEMA_VERSION,
      eventLightningContext: EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION,
      fireOutlineOverlay: FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION,
      fwiForecast: FWI_FORECAST_SCHEMA_VERSION,
      history: HISTORY_SCHEMA_VERSION,
      lightningOverlay: LIGHTNING_OVERLAY_SCHEMA_VERSION,
      meteoalarmOverlay: METEOALARM_OVERLAY_SCHEMA_VERSION,
      outlineSeries: OUTLINE_SERIES_SCHEMA_VERSION,
      passes: PASSES_SCHEMA_VERSION,
      snapshot: SNAPSHOT_SCHEMA_VERSION,
      swaths: SWATHS_SCHEMA_VERSION,
      windOverlay: WIND_OVERLAY_SCHEMA_VERSION,
    }).toEqual(BUILT_WIRE_VERSIONS);
  });
});
