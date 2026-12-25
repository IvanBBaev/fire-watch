/**
 * The wire version each parser in this build was written to read (ADR-006).
 *
 * The parsers compare against the constants in `@fire-watch/contracts`, so on its own a
 * bump there would compile, and the parser would accept a body it has never been checked
 * against. These literals are the second signature: after a bump this file does not
 * typecheck until someone has read the parser named beside the entry, updated it and
 * restated the version. Never change a number here without doing that.
 *
 * Nothing imports the value at run time, so it costs the bundle nothing.
 */

import type { WireSchemaVersions } from '@fire-watch/contracts';

export const PARSED_WIRE_VERSIONS = {
  /** `parseCemsOverlay`, in contracts. */
  cemsOverlay: 1,
  /** `core/event-detections.ts` */
  eventDetections: 1,
  /** `ui/event/lightning-context-note.tsx` */
  eventLightningContext: 1,
  /** `core/fire-outlines.ts` */
  fireOutlineOverlay: 1,
  /** Not read by the web yet. */
  fwiForecast: 1,
  /** `core/history-body.ts` */
  history: 1,
  /** `core/lightning.ts` */
  lightningOverlay: 1,
  /** `core/meteoalarm.ts` */
  meteoalarmOverlay: 1,
  /** `parseOutlineSeries`, in contracts. */
  outlineSeries: 1,
  /** `core/passes.ts` */
  passes: 1,
  /** `core/feed/parse-snapshot.ts`, which guards the shape and not the number. */
  snapshot: 2,
  /** `core/pass-swaths.ts` */
  swaths: 1,
  /** `core/wind.ts` */
  windOverlay: 1,
} as const satisfies WireSchemaVersions;
