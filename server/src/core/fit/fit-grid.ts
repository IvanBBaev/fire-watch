/**
 * The parameter grid a clustering fit sweeps (TASKS D7; review 11 §4.3–4.4; ADR-002 D5).
 *
 * Config-as-data: the axes are a versioned value, and the report cites its digest, so
 * "the fit swept the usual grid" is a checkable statement.
 *
 * Review 30 E-4 (founder D7): MODIS is historical only. Keep the baseline
 * footprint rule and sweep VIIRS radius, link horizon and eviction window.
 * A short window can evict a cluster before its link horizon. That is part of
 * the experiment: clamping the window would silently duplicate grid cells.
 *
 * ε_geo is not on the grid: it is fitted separately on 2025 under the exemption in 11
 * §9.1 (the SEVIRI/FCI record before 2025 is not the instrument in service), with the
 * selected config as its base. Its axis lives here so it is cited under the same digest.
 */

import type { LiveSourceId } from '@fire-watch/contracts';

import type { ClusteringParams, EpsRule } from '../clustering/clustering-params.js';
import { defineConfig, type VersionedConfig } from '../config/versioned-config.js';

export interface FitGridAxes {
  readonly epsViirsKm: readonly number[];
  readonly tLinkHours: readonly number[];
  readonly activeWindowHours: readonly number[];
  readonly epsGeoKm: readonly number[];
}

export const FIT_GRID: VersionedConfig<FitGridAxes> = defineConfig(
  'clustering_fit_grid',
  'clustering_fit_grid_v2',
  {
    epsViirsKm: [0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5],
    tLinkHours: [24, 36, 48, 60, 72],
    activeWindowHours: [48, 72, 96],
    epsGeoKm: [3, 4, 5, 6, 8],
  } as const,
);

export interface GridCell {
  readonly id: string;
  readonly slice: 'modis_footprint';
  /** [VIIRS, T_LINK, active window]. Neighbours differ by one step on one axis. */
  readonly index: readonly [number, number, number];
  readonly epsViirsKm: number;
  /** Retain the report's null marker for footprint-based MODIS. */
  readonly epsModisKm: null;
  readonly tLinkHours: number;
  readonly activeWindowHours: number;
}

const VIIRS_SOURCES: readonly LiveSourceId[] = [
  'firms:viirs:snpp',
  'firms:viirs:noaa20',
  'firms:viirs:noaa21',
];

const GEO_SOURCES: readonly LiveSourceId[] = ['lsasaf:seviri:frp-pixel', 'lsasaf:fci:frp-pixel'];

export function gridCells(axes: FitGridAxes = FIT_GRID.values): readonly GridCell[] {
  const cells: GridCell[] = [];
  axes.epsViirsKm.forEach((viirs, iv) => {
    axes.tLinkHours.forEach((link, it) => {
      axes.activeWindowHours.forEach((window, iw) => {
        cells.push({
          id: `modis_footprint/v${String(viirs)}/t${String(link)}/w${String(window)}`,
          slice: 'modis_footprint',
          index: [iv, it, iw],
          epsViirsKm: viirs,
          epsModisKm: null,
          tLinkHours: link,
          activeWindowHours: window,
        });
      });
    });
  });
  return cells;
}

export function sliceShape(axes: FitGridAxes = FIT_GRID.values): number[] {
  return [axes.epsViirsKm.length, axes.tLinkHours.length, axes.activeWindowHours.length];
}

/** Replace only the swept values. The baseline digest pins the MODIS rule. */
export function cellParams(cell: GridCell, base: ClusteringParams): ClusteringParams {
  if (base.epsBySource['firms:modis'].kind !== 'footprint')
    throw new Error('D7 requires the MODIS footprint rule');
  const epsBySource: Record<LiveSourceId, EpsRule> = { ...base.epsBySource };
  for (const source of VIIRS_SOURCES) epsBySource[source] = { kind: 'fixed', km: cell.epsViirsKm };
  return {
    ...base,
    epsBySource,
    tLinkHours: cell.tLinkHours,
    activeWindowHours: cell.activeWindowHours,
  };
}

/** The base with every GEO source at `epsGeoKm` — the ε_geo sweep (11 §9.1 exemption). */
export function geoParams(epsGeoKm: number, base: ClusteringParams): ClusteringParams {
  const epsBySource: Record<LiveSourceId, EpsRule> = { ...base.epsBySource };
  for (const source of GEO_SOURCES) epsBySource[source] = { kind: 'fixed', km: epsGeoKm };
  return { ...base, epsBySource };
}

/** Version of a grid cell's config. Distinct from `clustering_params_v*`: never deployable. */
export const FIT_CELL_CONFIG_VERSION = 'clustering_params_fit_cell_v1';

/** A cell's parameters as a versioned config, so the report can cite its digest. */
export function cellConfig(params: ClusteringParams): VersionedConfig<ClusteringParams> {
  return defineConfig('clustering_params', FIT_CELL_CONFIG_VERSION, params);
}
