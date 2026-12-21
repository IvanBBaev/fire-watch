# Esri World Imagery

| Field | Record |
| --- | --- |
| Canonical detection ID | None. This is not a detection feed. |
| Use | Optional imagery toggle |
| Terms or review status | Service agreement and dynamic attribution |
| Inventory date | 2026-12-21 |

The [Esri MapLibre FAQ](https://developers.arcgis.com/maplibre-gl-js/faq/)
requires “Powered by Esri” attribution. Checked 2026-12-21.
Display the plugin's current provider list with the service branding.
Test it at each supported zoom and at narrow widths. A static list can
become stale when the imagery provider changes.

Before activation, verify the account agreement, metering, approved
origins and [browser disclosure](../legal/dpa-inventory.md). Do not
mirror tiles or export imagery under this record.

## Credit register

From `packages/contracts/src/credits.ts`. Preserve placeholders until rendering.

- `esri-world-imagery` — Powered by Esri
