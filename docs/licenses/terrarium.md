# Tilezen terrain tiles

| Field | Record |
| --- | --- |
| Canonical detection ID | None. This is not a detection feed. |
| Use | Terrain mirror and hillshade via infra/tiles/dem-mirror.ts |
| Terms or review status | Component-specific attribution |
| Inventory date | 2026-12-21 |

[Tilezen source register](https://github.com/tilezen/joerd/blob/master/docs/attribution.md),
checked 2026-12-21: “Attribution is required for many terrain tile data providers.”
The [AWS dataset](https://registry.opendata.aws/terrain-tiles/) supplies the
Terrarium PNGs. The format does not determine the licence.

Use the short corner line with the detailed EU-DEM, USGS and NOAA ETOPO1
credits below. Check actual component coverage for the entire mirror,
including low zooms beyond Bulgaria. Verify the upstream terms for each
component before distributing tile archives or expanding the extent.

## Credit register

From `packages/contracts/src/credits.ts`. Preserve placeholders until rendering.

- `terrarium-short` — Terrain: Mapzen/Tilezen & sources
- `terrarium-eu-dem` — Produced using Copernicus data and information funded by the European Union - EU-DEM layers
- `terrarium-usgs` — courtesy of the U.S. Geological Survey
- `terrarium-etopo1` — ETOPO1 1 Arc-Minute Global Relief Model courtesy of NOAA
