# `docs/licenses/` — pinned licence texts

Attribution is the licence fee (09 §2.3). This directory is where that fee is made
auditable: one file per external data source, each carrying the governing terms **as
text in this repository**, so that a later question ("under what terms were we allowed
to redistribute this in August 2026?") is answered by `git log` rather than by a
provider page that has since been rewritten.

Required by TASKS A23 and review 09 §2.3 item 5 — *"Pin licence versions: copy each
licence/notice text + date into `docs/licenses/` at integration time."*

## The rule

**A new adapter that fetches or displays third-party data does not land without a file
in this directory.** The file is part of the adapter's PR, not a follow-up. Concretely,
a reviewer blocks the PR if any of the following is missing:

1. The **source name and its canonical source id** (A10, `packages/contracts/src/sources.ts`),
   or an explicit note that the feed carries no registered id.
2. The **licence identifier** — a named standard (`CC BY 4.0`, `CC0 1.0`, `ODbL 1.0`)
   or the provider's own instrument (e.g. "EUMETSAT Data Policy, amended 27 June 2024").
3. The **governing terms**: the full text for a short notice, or a **verbatim quote** of
   the operative clauses for a long standard licence — in which case the standard is
   named and linked instead of pasted in full.
4. The **attribution string we must display**, byte-identical to the row in
   `docs/DATA-SOURCES.md` § "Attribution strings — verbatim" and therefore to
   `packages/contracts/src/credits.ts` (CI-13 asserts the rendered block against that table).
5. The **URL the terms were taken from**, and the **date retrieved**.
6. **Open items** — anything that could not be established from a primary source, stated
   as an open item. A guessed licence term is worse than an admitted gap: the gap gets
   closed, the guess gets shipped.

Changing an upstream licence is a *code* event: update the file, update the attribution
table, update `credits.ts`, in one PR.

## Two dates, deliberately

Each file records both:

- **Terms verified upstream** — when the wording was last checked against the provider's
  own page or PDF. For most of this set that is `2026-07-22`, the verification date of
  `docs/reviews/09-legal-licensing.md`, which quoted the primary sources directly. The
  exception is ECMWF Open Data, whose two governing pages were fetched and transcribed
  directly on `2026-08-15` — review 09 never covered that source.
- **Pinned into this file** — when the text was transcribed here (`2026-08-15` for the
  initial set).

They are separate because only the first one carries legal weight. A file pinned today
from a quote verified three weeks ago is still a three-week-old check, and saying so is
the point of the field. Re-verification cadence: at each gate (GATE-MVP / GATE-v1 /
GATE-v2 in 09 §1) and whenever a provider announces a policy change.

## Inventory

| File | Source | Canonical id(s) | Licence | Status |
|---|---|---|---|---|
| [`nasa-firms.md`](./nasa-firms.md) | NASA FIRMS / LANCE — VIIRS + MODIS active fire | `firms:viirs:snpp`, `firms:viirs:noaa20`, `firms:viirs:noaa21`, `firms:modis` | CC0 1.0 + LANCE disclaimer | Adapter landed (C1) |
| [`effis.md`](./effis.md) | EFFIS — fire danger (FWI) + burnt areas | `effis:layers` | CC BY 4.0 | Adapter landed (C4) |
| [`ecmwf-open-data.md`](./ecmwf-open-data.md) | ECMWF Open Data — IFS/AIFS forecasts | `weather:context` | CC BY 4.0 + ECMWF Terms of Use (apply in addition) | Adapter landed (C4); terms pinned from primary sources 2026-08-15; five `derived:ecmwf` components in `credits.ts`, first rendered by the F14 wind layer (Layers panel while on, credits page) |
| [`eumetsat-lsa-saf.md`](./eumetsat-lsa-saf.md) | EUMETSAT LSA SAF FRP-PIXEL; EUMETSAT Data Policy (also governs the CLM sidecar) | `lsasaf:seviri:frp-pixel`, `lsasaf:fci:frp-pixel`, `eumetsat:clm` | CC BY 4.0 (Core Data) | Decoder landed (C3); fetch adapter pending |
| [`copernicus-sentinel.md`](./copernicus-sentinel.md) | Copernicus Sentinel-3 SLSTR FRP (via EUMETSAT Data Store / CDSE) | `eumetsat:slstr:frp` | EU legal notice (Reg. 377/2014) | Wave 2 — no adapter yet |
| [`openstreetmap-basemap.md`](./openstreetmap-basemap.md) | OpenStreetMap data; OpenFreeMap / OpenMapTiles tiles | — (basemap, no feed id) | ODbL 1.0 (+ produced-work rules) | Rendered by the web map |
| [`open-meteo.md`](./open-meteo.md) | Open-Meteo — **fenced to dev use**, not a source of record | — (must not reach a public surface) | CC BY 4.0 data / non-commercial free *service* tier | Fence record, no adapter |
| [`geonames.md`](./geonames.md) | GeoNames — settlement gazetteer for place search | — (build-time asset) | CC BY 4.0 | Asset built by `infra/geodata` (TASKS F) |
| [`natural-earth.md`](./natural-earth.md) | Natural Earth admin-1 — oblast polygons for the region filter | — (build-time asset) | Public domain | Asset built by `infra/geodata` (TASKS F) |
| [`openstreetmap-static-sources.md`](./openstreetmap-static-sources.md) | OpenStreetMap — static hot-source mask (solar parks, thermal plants, refineries/steel works, flares) | — (build-time asset) | ODbL 1.0 (derivative database; share-alike on the asset) | Asset built by `pnpm run geodata:static-sources` (TASKS F16) |
| [`celestrak.md`](./celestrak.md) | CelesTrak — GP orbital elements for satellite-pass predictions | — (input to derived pass times) | None published (usage policy only; citation requested) | Internal refresh only. Public pass and swath routes disabled (R5-BIZ-6) |
| [`firesat.md`](./firesat.md) | Earth Fire Alliance FireSat | `efa:firesat` | Clearance pending | Evaluation only. Runtime imports blocked (R5-BIZ-6) |
| [`eumetsat-mtg-li.md`](./eumetsat-mtg-li.md) | EUMETSAT MTG LI L2 Lightning Flashes (Data Store `EO:EUM:DAT:0691`) | — (context layer, no detection feed) | CC BY 4.0 (Core Data, EUMETSAT Data Policy 25 Nov 2025) | Adapter + decoder + route landed credential-gated (TASKS F18); no account yet, no real product fetched |
| [`eea-natura2000.md`](./eea-natura2000.md) | EEA Natura 2000 sites — SPA/SCI polygons for the protected-site layer and event note (V2-F1) | — (build-time asset) | CC BY 4.0 (EEA legal notice) | Asset built by `pnpm run geodata:natura2000` (V2-F1); rendered (`/credits`, Layers panel) |
| [`esa-worldcover.md`](./esa-worldcover.md) | ESA WorldCover 10 m 2021 v200 — land-cover class shares over the polling box (DS-7) | — (build-time asset) | CC BY 4.0 | Product built by `pnpm run geodata:worldcover` (TASKS D10); web grid by `pnpm run geodata:landcover-web` (V2-F4); rendered (`/credits`) |
| [`nasa-gibs.md`](./nasa-gibs.md) | NASA GIBS — VIIRS SNPP true-colour daily imagery (event-page before/after comparison) | — (imagery for context, no detection feed; nothing ingested) | NASA open data, acknowledgement requested | Client-direct tiles + panel landed (TASKS V2-E2); terms recorded from the 8/2026 verification |
| [`copernicus-ems.md`](./copernicus-ems.md) | Copernicus EMS Rapid Mapping — wildfire activation list and AOI extents (event-page badge) | — (context, no detection feed; freshness row `cems:activations`) | EU terms: reproduction and distribution allowed with the source cited per the Citation Guidelines | Poller + route + badge landed (TASKS V2-E3); API undocumented |
| [`meteoalarm.md`](./meteoalarm.md) | MeteoAlarm warnings | — | Legacy feed notice and additional redistribution terms | National Atom feeds and CAP details, freshness ID `meteoalarm:warnings` |
| [`protomaps.md`](./protomaps.md) | Protomaps basemap | — | Per-input terms, including ODbL 1.0 | Self-hosted PMTiles extract via infra/tiles |
| [`noto.md`](./noto.md) | Noto Sans glyphs | — | SIL Open Font License 1.1 | Regular, Bold and Italic glyph generation |
| [`copernicus-dem.md`](./copernicus-dem.md) | Copernicus DEM GLO-30 | — | COP-DEM-GLO-30-F licence, articles 4–6 | Planned elevation and derived terrain |
| [`terrarium.md`](./terrarium.md) | Tilezen terrain tiles | — | Component-specific attribution | Terrain mirror and hillshade via infra/tiles/dem-mirror.ts |
| [`esri.md`](./esri.md) | Esri World Imagery | — | Service agreement and dynamic attribution | Optional imagery toggle |
| [`landsat.md`](./landsat.md) | USGS Landsat | `firms:landsat` | USGS product-specific citation guidance | Reserved detection feed and optional imagery credit |
| [`eox-cloudless.md`](./eox-cloudless.md) | EOX Sentinel-2 cloudless | — | Commercial agreement pending | Dropped from public builds under ADR-001 A1.3 |
| [`edo.md`](./edo.md) | European Drought Observatory | — | Pending indicator selection | Planned V3-F1, no runtime source |
| [`gwis.md`](./gwis.md) | Global Wildfire Information System | — | CC BY 4.0 for covered EU content, exceptions apply | Fire weather layers and point queries |
| [`ororatech.md`](./ororatech.md) | OroraTech FRP | `ororatech:frp` | No agreement recorded | Reserved registry entry only |
| [`cams.md`](./cams.md) | CAMS European air quality forecasts | — | Product review pending | V2-B4 on hold |

A record can document a restriction or an unresolved question. Its presence
alone never authorizes use. The inventory test in
`server/src/app/licence-inventory.test.ts` checks credit, detection-source
and adapter coverage. The project-authored derivation notice is defined
by ADR-001 A1.4 and rendered from `credits.ts`. Check upstream terms again
at beta and launch under [GATES](../GATES.md).

## Redistribution matrix

**V2-Q4, 2026-12-21.** This is the engineering scope for the proposed REST,
OGC, MCP and embed products. It applies the [recorded source decisions](../decisions/founder-2026-10-30/data-policy.md)
and [archive decision GP-8](../decisions/founder-2026-10-30/governance-product.md).
Each source name links to the evidence and attribution requirements.

- **Hold** excludes the use from the proposed product. An unknown source,
  product version or licence tier starts here.
- **Review** identifies a candidate output for a documented release review.
  It grants no access. Check the exact input product, field list, notices and
  distribution channel against the linked terms.
- **Display** limits use to the credited first-party view described in the
  row, subject to that record's conditions. An external widget requires a
  separate review even if it uses an iframe.

Raw includes source rows, pixels, tiles and losslessly repackaged data.
Derived means a Fire Watch calculation such as a clustered event or an
aggregate. Changing format, clipping a raster or returning a record through
a tool does not make it an aggregate. For a mixed result, apply the most
restrictive decision across its inputs. Omit a restricted field only if
the remaining values can be computed without that input.

| Record | Raw | Derived | First-party view | Scope and evidence needed |
| --- | --- | --- | --- | --- |
| [nasa-firms](./nasa-firms.md) | Hold | Review | Display | Event IDs and lineage with FIRMS acknowledgement and LANCE notices. Keep the raw archive private under GP-8. |
| [effis](./effis.md) | Hold | Hold | Display | Show attributed danger layers and burned areas. Exclude raster exports, WFS copies and point-value relays from new APIs pending layer review. |
| [gwis](./gwis.md) | Hold | Hold | Display | Confirm layer rights and query terms before passing point results to third parties. |
| [copernicus-ems](./copernicus-ems.md) | Hold | Hold | Display | Show the activation badge and source link. Do not relay the undocumented endpoint or its AOI data. |
| [ecmwf-open-data](./ecmwf-open-data.md) | Hold | Review | Display | Review forecast summaries with source, changes, licence and liability notices. |
| [eumetsat-lsa-saf](./eumetsat-lsa-saf.md) | Hold | Review | Display | Only verified Core SAF fire products qualify for review. Keep Recommended original numerical values out. |
| [eumetsat-mtg-li](./eumetsat-mtg-li.md) | Hold | Review | Display | Limit to the recorded Level 2 product and credited lightning context. Do not extend the verdict to Level 1. |
| [copernicus-sentinel](./copernicus-sentinel.md) | Hold | Review | Display | Check SLSTR product and delivery-platform conditions. Identify any changes. |
| [openstreetmap-basemap](./openstreetmap-basemap.md) | Hold | Hold | Display | Preserve the OSM link and provider credits. No hosted tile relay. |
| [openstreetmap-static-sources](./openstreetmap-static-sources.md) | Hold | Review | Display | Distinguish event flags from the underlying mask. Resolve database share-alike scope before export. |
| [protomaps](./protomaps.md) | Hold | Hold | Display | Check the build's constituent sources before offering extracts. |
| [noto](./noto.md) | Hold | Hold | Display | Package matching font notices and licence with glyphs before shipping. |
| [geonames](./geonames.md) | Hold | Review | Display | Place labels need source and change notices. Exclude gazetteer dumps. |
| [natural-earth](./natural-earth.md) | Hold | Review | Display | Region labels only. Verify the layer version and other inputs. |
| [eea-natura2000](./eea-natura2000.md) | Hold | Review | Display | Review site overlap summaries separately from the geometry. |
| [esa-worldcover](./esa-worldcover.md) | Hold | Review | Display | Land-cover shares only, with the recorded version and credit. |
| [nasa-gibs](./nasa-gibs.md) | Hold | Hold | Display | Direct before/after comparison. No imagery proxy for API consumers. |
| [copernicus-dem](./copernicus-dem.md) | Hold | Review | Review | Verify the DEM instance and apply the correct distribution or adaptation notice and disclaimer. |
| [terrarium](./terrarium.md) | Hold | Hold | Display | Require component coverage and notices for the chosen hillshade extent. |
| [esri](./esri.md) | Hold | Hold | Review | Verify the service agreement and dynamic credits before activating imagery. |
| [meteoalarm](./meteoalarm.md) | Hold | Hold | Review | Confirm the additional Atom redistribution terms before public use. |
| [celestrak](./celestrak.md) | Hold | Hold | Hold | Internal prediction only under R5-BIZ-6. Neither swaths nor pass times are cleared. |
| [open-meteo](./open-meteo.md) | Hold | Hold | Hold | Development only. |
| [cams](./cams.md) | Hold | Hold | Hold | Confirm exact ADS product terms first. |
| [edo](./edo.md) | Hold | Hold | Hold | No indicator selected. |
| [firesat](./firesat.md) | Hold | Hold | Hold | Evaluation fixtures only, including for clustering. |
| [landsat](./landsat.md) | Hold | Hold | Hold | Reserved feed. Review product and partner notices first. |
| [ororatech](./ororatech.md) | Hold | Hold | Hold | Reserved feed without a recorded grant. |
| [eox-cloudless](./eox-cloudless.md) | Hold | Hold | Hold | Dropped layer. Revisit only with edition-specific permission. |

### Release evidence

Keep V2-G1, V3-D1, V3-D3 and V3-D4 blocked. Before issuing a key or exposing
a result, record the reviewed source versions, output fields, sample payload
or rendered credit, dated permission and reviewer. Check attribution through
pagination, downloads, tool results and embedded views. A sample event based
on FIRMS with an optional EFFIS danger value can enter review only after
the value and any calculation depending on it are removed. A detection
table converted to GeoJSON remains raw.

The [B4 review](../legal/launch-checklist.md), final API terms, founder
approval and the separate release freeze still apply. The inventory test
checks coverage and protected rows. It cannot grant permissions or inspect
production traffic.

## Not legal advice

These files are an engineering record of terms as published, transcribed for auditability.
They are not legal advice and do not replace the counsel items collected in
`docs/reviews/09-legal-licensing.md` §10.
