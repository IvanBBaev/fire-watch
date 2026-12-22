/** Platform labels and cloud attribution shared by the map, credits and satellite panel. */

export type PassPlatformId = 'snpp' | 'noaa20' | 'noaa21' | 's3a' | 's3b';

export type ElementsState = 'current' | 'stale' | 'missing';

/**
 * Platform and instrument names are proper nouns, not catalog copy: they read the same in
 * every language, like "VIIRS" in the source badges.
 */
export const PASS_PLATFORM_LABELS: Readonly<Record<PassPlatformId, string>> = {
  noaa20: 'NOAA-20 · VIIRS',
  snpp: 'Suomi NPP · VIIRS',
  noaa21: 'NOAA-21 · VIIRS',
  s3a: 'Sentinel-3A · SLSTR',
  s3b: 'Sentinel-3B · SLSTR',
};

/** The document-level description of what `cloud_forecast_pct` is. */
export interface PassesCloud {
  readonly kind: 'forecast';
  readonly provider: 'ecmwf-open-data';
  readonly model: 'ifs';
  readonly param: 'tcc';
  readonly at: 'culmination';
  readonly method: 'linear_in_time';
  readonly runs: readonly string[];
  readonly available_at: string;
  readonly cloud_cover_version: string;
}

/**
 * Whether the document shows any forecast cloud: a block that names at least one run. A
 * block with no runs answered no pass, so nothing ECMWF-derived is on screen — no caveat
 * and no credit are owed.
 */
export function passesCloudShown(cloud: PassesCloud | null): boolean {
  return cloud !== null && cloud.runs.length > 0;
}
