# Dataset register — the corpora a result cites

_Status: register, opened 2026-09-03 on review 23 E1. One entry per corpus version. A fit
report, a calibration, a constellation replay or a checkpoint report cites an entry here by
its id (`DS-n`), never "the backfill". A new entry is the refit trigger for anything fitted
on the old one (GATES §2). D7 does not start until its inputs carry a `--check` date. Written
in the dated-notes convention of `DATA-SOURCES.md`: nothing is edited in place; a change is a
dated line under the entry's history._

## 0. How an entry works

1. **Identity is the tuple, not the disk.** For a downloaded corpus: plan id, plan digest,
   area, polling-bbox version, and the sha256 of the manifest at the last `--check`. For the
   live record: the version and digest of every config that decides _what is recorded_ — not
   how it is processed; processing digests belong to the result that cites the corpus. Host,
   path, operator and date are provenance: recorded, never identity.
2. **Opened when the plan exists in code, dated when the data exists on disk.** An entry whose
   "last `--check`" field is blank names a corpus that does not exist yet, and every consumer
   that would cite it is blocked whatever its task status says.
3. **Reprocessings are lines, not edits.** A promotion run (`sp_swap_sanity_v1`, C7), a
   re-download after a failed chunk, a widened plan under a new version: each is a dated line
   under **History** with its outcome. The table above the history never changes; a change of
   identity is a new entry (`DS-n.1`).
4. **Consumers are listed the day they cite.** The fit report, L-13, L-14 or CP1 report that
   cites `DS-n` is added to the entry's consumer list in the same change. Two fits a season
   apart are then comparable by their inputs, not by memory.
5. **Retention floors are rules, not schedules.** Where an entry carries a floor, it is the
   minimum below which the retention schedule (OPERATIONS §6.2 rule 11; owner pending, 23 E3)
   may not go.

## 1. Entries

### DS-1 — FIRMS 2020–2025 standard-processing archive

| Field                                                 | Value                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan                                                  | `firms_sp_backfill_2020_2025_v1` — `server/src/core/backfill/backfill-plan.ts` (TASKS B8)                                                                                                                                                                                         |
| Plan digest                                           | `52345198` — the 8-hex FNV-1a digest `defineConfig` computes over the canonical JSON of the plan's values. The manifest header pins the same value as `plan_digest`; a run refuses to resume under any other.                                                                       |
| Area                                                  | `20,39,31,46` (west,south,east,north) — `polling_bbox_v1`, digest `91e946a7`                                                                                                                                                                                                       |
| Sources · products · tier                             | `firms:modis` → `MODIS_SP`; `firms:viirs:snpp` → `VIIRS_SNPP_SP`; `firms:viirs:noaa20` → `VIIRS_NOAA20_SP`; every row `product_tier = sp` (reprocessed geolocation and confidence — DATA-SOURCES §A1.1)                                                                                |
| Window and chunking                                   | 2020-01-01 … 2025-12-31 inclusive; ≤10-day Area API chunks that never cross a calendar year — 37 per year, 222 per source, 666 in total                                                                                                                                            |
| Layout                                                | `$FIRE_WATCH_ARCHIVE_DIR/firms/<product>/<year>/<product>_<start>_<N>d.csv`; manifest `firms/sp-backfill-manifest.json`, atomic `.partial` writes (OPERATIONS §6.4)                                                                                                                 |
| Season split                                          | fit 2020–2023 · calibrate 2024 · test 2025, touch-once (GATES §2). A directory selection, because no chunk straddles a year.                                                                                                                                                       |
| Known gaps by design                                  | **NOAA-21**: FIRMS serves it NRT-only, so it is absent here and from everything derived from this entry; L-14's NOAA-21 rows exist only in DS-2, and NOAA-20 stands in for them as a stated assumption (GATES L-14). **GEO (MTG FRP-PIXEL, LSA SAF)**: not FIRMS, not in this plan — DS-4.                                                            |
| Fetched                                               | **Not yet.** Needs a FIRMS MAP_KEY and a host with the archive volume (TASKS B8; EXTERNAL-ACCOUNTS.md).                                                                                                                                                                            |
| Manifest sha256 at last `--check`                     | —                                                                                                                                                                                                                                                                                 |
| Last `--check` (`backfill-cli.js --check`, offline)   | —                                                                                                                                                                                                                                                                                 |
| Failed or skipped chunks                              | —                                                                                                                                                                                                                                                                                 |
| Reprocessings                                         | none. Promotion runs are listed per month with the sanity report's outcome and whether the swap ran or dry-ran.                                                                                                                                                                   |
| Consumers                                             | none yet. Expected: D7 fit report; L-13 (2024 calibration); CP1 report (GATES §4); L-14 (2027 constellation replay, with DS-2 for NOAA-21).                                                                                                                                        |
| Retention floor                                       | forever. It is the product's input, small, and re-fetchable only while FIRMS keeps SP and the key works (OPERATIONS §6.4).                                                                                                                                                         |

**History**

- 2026-08-13 — plan v1 defined in code; runner, manifest and `--check` green (WORKLOG). No archive exists.
- 2026-09-03 — entry opened (review 23 E1). Blocked on B8's externals; the backfill has not started.

### DS-2 — Season-1 live record (the 2026 shadow season)

The rows the poller records this season are a corpus in their own right and the only one
that cannot be re-fetched: NRT positions and confidence as they were at the time, the
`available_at` per detection (C9), the weather fields at overpass, the EFFIS layers, and the
NOAA-21 rows no SP product will ever contain.

| Field                                                       | Value                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What decides what is recorded (identity)                    | `source_registry_v3` (same live poll set as `source_registry_v2`) · `polling_bbox_v1` `91e946a7` · `weather_context_v1` `5f0fb76e` (`10u`, `10v`, `2t`, `2d`, `tp`, `tcc` at overpass, ECMWF Open Data) · `effis_layers_v3` `e77b6802` (`mf010.fwi` today, GWIS `ecmwf.fwi` for days +1 to +9, `modis.ba.poly.week`) · `ingest_anomaly_v1` `8227a5c2` (what is quarantined instead of stored). A bump to any of these opens DS-2.1 dated with the bump. |
| Not identity                                                | `pass_table_v0`, `freshness_budgets_v1`, `clustering_params_v1`, `alert_gating_v1`, `lifecycle_params_v1` — processing and observability, cited by results and replays, not by the record.                                                                                                                                                                                                                                       |
| Sources · tier                                              | every `SOURCE_REGISTRY` source the poller is configured for, `product_tier = nrt`; NOAA-21 VIIRS included                                                                                                                                                                                                                                                                                                                         |
| First recorded day                                          | — (no host; TASKS C1 open)                                                                                                                                                                                                                                                                                                                                                                                                        |
| Last recorded day                                           | —                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Known gaps                                                  | every day between the plan's "early September 2026" and the first recorded day (21 §5.7, 23 §5.5)                                                                                                                                                                                                                                                                                                                                 |
| Reprocessings                                               | NRT→SP month swaps (C7) retire an NRT partition and keep it; the retired partition stays part of this entry (lineage rule requested of ADR-002, 23 E2 — pending)                                                                                                                                                                                                                                                                  |
| Consumers                                                   | none yet. Expected: CP1 report; C9 lag histograms; L-14 (NOAA-21 rows); the CLM sidecar comparison (DATA-SOURCES §E2).                                                                                                                                                                                                                                                                                                             |
| Retention floor (proposed 23 E5; decision 23 E3 pending)    | `available_at` per detection → CP1 + one season · `availability.json` responses → forever · raw CLM per overpass → CP1 + one season · six ECMWF fields at overpass → CP1 + one season · EFFIS FWI daily images → forever · poison evidence (T2) → forever · **NOAA-21 NRT rows → forever**                                                                                                                                       |

**History**

- 2026-09-03 — entry opened (review 23 E1, E5). No row recorded yet.
- 2026-09-28 — `effis_layers_v1` → `v2`: the v1 names are not routed by the live mapserver (`LayerNotDefined` / 502), so v1 never produced a servable copy. No row had been recorded under v1, so the bump opens no DS-2.1.
- 2026-10-24 — `effis_layers_v2` `023fa090` → `effis_layers_v3` `e77b6802` (V2-B1): adds nine GWIS forecast layers. Recording had not started, so no existing DS-2 rows change.
- 2026-10-29 — `source_registry_v1` → `v2` (V3-P4): appends three reserved ids that are not polled, so which products are recorded is unchanged and the bump opens no DS-2.1. The catalogue version is independent of per-source detection stamps (R5-ARCH-3).
- 2026-12-21 — `source_registry_v3` makes reserved FireSat attach-only pending validation. No product, polling or detection stamp changes.

### DS-3 — EFFIS burnt-area labels, 2020–2025

The label set D7 fits against (GATES §2: "labeled against EFFIS burnt area"; TASKS D7). Not
the live `modis.ba.poly.week` layer DS-2 records, but the season archive of Rapid Damage
Assessment perimeters (DATA-SOURCES §D1: ≥30 ha via MODIS, smaller via Sentinel-2 since 2018).

| Field                    | Value                                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Plan | `effis_ba_v1` · `9bdffcb7` · `server/src/core/fit/effis-plan.ts` · WFS 1.1.0 GeoJSON, `polling_bbox_v1` (latitude first) |
| Fetch | `pnpm effis:archive --root <fit-input>` writes six layers and a manifest under `effis/`. Use a fresh root for a new snapshot. |
| Fetched | 2026-12-21T06:43:22.233Z · R5-DATA-2 |
| Last `--check` | 2026-12-21 · `pnpm effis:archive --root <fit-input> --check` verified the plan, filenames, byte counts, SHA-256 and feature counts offline. |
| Mapping floor | MODIS typically maps fires ≥30 ha. Sentinel-2 adds smaller perimeters since 2018. Coverage below 30 ha is uneven. |
| Licence | CC BY 4.0 · © European Union, 2020–2025, European Forest Fire Information System (EFFIS) |
| Consumers | D7 and L-13. Archive verification does not run the fit or unlock the test season. |
| Retention floor | Forever with DS-1. Retain the raw files and manifest outside Git. |

| Layer | Features | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `modis.ba.poly.2020` | 829 | 70,074,089 | `60102627706287367b2f7ab368936e05f9eba45fd9ab0e16a620ef6cd067cd20` |
| `modis.ba.poly.2021` | 748 | 2,204,641 | `afde119a68cc256729c40fbc169fa3a1d9da8256dc462de2ea214f248d4e0b5f` |
| `modis.ba.poly.2022` | 1811 | 6,349,184 | `36fac8b72715701124503e8cf14337f6a12f95ab7b8d14d43cd59cbf5e30fbfe` |
| `modis.ba.poly.2023` | 649 | 3,110,893 | `8f0cb39bde4a0ff0145fdd3f2eeab02ad7bc6c52018e65a8d539d99130948055` |
| `modis.ba.poly.2024` | 2448 | 10,853,133 | `bdbb5b4cd72bf7708d99ad5d24387bc9a2f35de9a7a6ce203a9d8a8d3491d936` |
| `modis.ba.poly.2025` | 2477 | 18,250,751 | `c6e5ae55ff72247fd0bef7f42e88e6475e7ecab6a5cd630e6b7410a0fd3cef08` |

The DS-6 snapshot has the same feature counts but different hashes for 2020, 2021,
2023 and 2025. Cite the snapshot used. The 2026 layer was absent from the WFS
capabilities on 2026-12-21.

**History**

- 2026-09-03 — entry opened (review 23 E1). Needs its own plan before D7 (23 §5.1).
- 2026-10-10 — archive access verified (TASKS D5). The season perimeters are served as WFS layers `modis.ba.poly.2016` … `modis.ba.poly.2025` on the same endpoint as the live layers, as GeoJSON cut to `polling_bbox_v1`. 2020–2025 were fetched and hashed for fixture sourcing (DS-6). There is still no plan in code: D7's label plan is still open, and DS-6's six files are a possible input for it, not its identity.

### DS-4 — LSA SAF GEO back-processing, 2025 (eps_geo fit)

GATES §2's exemption: GEO attach parameters are fitted on 2025 only, because LSA SAF
back-processing starts January 2025 — the touch-once test season — so eps_geo carries no
touch-once guarantee and is re-fitted on the first full post-2025 season.

| Field                    | Value                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| Plan                     | none in code.                                                                               |
| Identity (to be pinned)  | product ids and versions, extent, window, fetch date, manifest sha256 — the DS-1 shape.     |
| Fetched                  | —                                                                                           |
| Consumers                | none yet. Expected: D7 (eps_geo only, reported separately per GATES §2).                    |

**History**

- 2026-09-03 — entry opened (review 23 E1). No machinery exists; scheduled with D7's spec.

### DS-5 — OpenStreetMap static hot-source mask, osm-2026-09-30

The mask 11 §3.6 scores against and the web caveats and draws (TASKS F16): solar parks,
thermal power plants, heavy-industry sites and flares in Bulgaria and the served box. A
cited input, not a fitted one — but a replay that scores events cites it, because the same
detections score differently under a different mask.

| Field                   | Value                                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan                    | `pnpm run geodata:static-sources` — `infra/geodata/static-sources.ts` (pure transform, `OVERPASS_QUERY`, simplification tolerance 3 × 1e-4°) + `static-sources-cli.ts` (fetch, cache in `data/geodata-cache/`, write)                                 |
| Identity                | format `fire-watch/static-sources@1` · version `osm-2026-09-30` · OSM base `2026-09-30T13:19:30Z` · query sha256 `77b4ed0a…b0c6b7` · Overpass response sha256 `bce9a353…4afba` · asset sha256 `c50a9a78…83ef18`                                       |
| Area                    | bbox W20 S39 E31 N46 (the served box, which contains Bulgaria)                                                                                                                                                                                       |
| Contents                | 6366 sources: solar 6154, thermal_power 172, industrial 33, flare 7; dropped open ways 0, unclosed multipolygon outers 0. Inner rings are dropped (a hole in a site counts as the site). No OSM element ids.                                           |
| Asset                   | `web/src/assets/geodata/static-sources.json` — 238,695 B raw, 84,503 B gzip -9                                                                                                                                                                       |
| Licence                 | ODbL 1.0, derivative database (`docs/licenses/openstreetmap-static-sources.md`)                                                                                                                                                                      |
| Consumers               | `static_source_policy_v3` (server identity cycle: §3.6 override for thermal_power, industrial and flare, annotate for solar + §6.2 day-only quarantine, from boot; override `FIRE_WATCH_STATIC_SOURCES`) · replay fixtures S4/S10 (inline mask in `observations.staticSources`, version pinned as `static_source_mask`) · web event-detail and per-detection caveat (`static_source_caveat_v1`, 1 km) · Layers-panel mask layer (`ov=static`) |
| Refresh                 | quarterly; owner: the geodata job (`pnpm run geodata:static-sources`) run by the agent/CI, each new version signed off by the founder before it ships (ruling 2026-10-30, provisional). A refresh is a new version string and a new DS-5.n line; it takes a worker restart to load, after which the identity cycle re-evaluates every live event whose recorded mask or policy version differs (500 per tick) and releases or applies the verdict — rescoring on a mask change is automatic. |
| Retention floor         | every version recorded in `fire_events.static_source_mask_version` (migration 021, per event decision; ADR-002 D7) — replay of a decision needs that exact version. Git keeps them all. |

**History**

- 2026-09-30 — entry opened with `osm-2026-09-30` (TASKS F16).
- 2026-10-01 — consumer moved to `static_source_policy_v2`; mask version recorded per event (migration 021); mask refresh triggers re-evaluation of live events.
- 2026-10-30 — consumer moved to `static_source_policy_v3` (founder ruling: solar annotates instead of overriding; the other kinds still override). The non-sticky sweep re-evaluates live events with a v2 decision. Refresh owner set (`docs/decisions/founder-2026-10-30/data-policy.md`).

### DS-6 — EFFIS burnt-area fixture candidates, 2020–2025 (fetched 2026-10-10)

This is the A6 fixture-sourcing input (IMPLEMENTATION-PLAN "pin the S1–S6 fire dates
against it"; TASKS D5). It has two parts: the six season layers of EFFIS burnt-area
perimeters over the polling box, and the ranked per-scenario selection cut from them. It is
not a fit corpus. No fixture replays these perimeters. They choose the dates and places a
real-data fixture is cut from.

| Field     | Value |
| --------- | ----- |
| Plan      | `pnpm run geodata:effis-ba` — `infra/geodata/effis-ba-candidates.ts` (pure parse and selection rules, `RULES_VERSION` `effis_ba_candidates_v1`) + `effis-ba-candidates-cli.ts` (fetch, cache in `data/effis-ba-cache/`, write) |
| Identity  | format `fire-watch/effis-ba-candidates@1` · rules `effis_ba_candidates_v1` · the six source files below · outline `web/src/assets/geodata/oblasts.json` (built from Natural Earth 10m admin-1 v5.1.2, source sha256 `22d0e3ad…62fb5`) · asset sha256 `c9db2337…53041b` |
| Request   | `https://maps.effis.emergency.copernicus.eu/effis?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=modis.ba.poly.<YEAR>&OUTPUTFORMAT=geojson&BBOX=39,20,46,31,urn:ogc:def:crs:EPSG::4326` (WFS 1.1.0 axis order is lat,lon, so this is `polling_bbox_v1` W20 S39 E31 N46); fetched 2026-10-10 17:59Z |
| Area      | bbox W20 S39 E31 N46 (`polling_bbox_v1`) |
| Asset     | `server/fixtures/effis-ba-candidates.json` — 17,150 B. The raw layers stay in the git-ignored cache. |
| Licence   | CC BY 4.0 — "© European Union, 2020–2025, European Forest Fire Information System (EFFIS)" (DATA-SOURCES §D1, attribution row 12), carried in the asset |
| Consumers | none yet. Expected: the real-data recuts of S1/S2/S6 (D5), and S3 once D10 lands. D6 for S7–S16, if it sources from the archive. |
| Refresh   | none planned. EFFIS revises perimeters (`LASTUPDATE`), so a refetch is a new DS-6.n line with new hashes. The selection is regenerated only on purpose. |

| Layer                | Perimeters | Bytes      | sha256                                                             |
| -------------------- | ---------- | ---------- | ------------------------------------------------------------------ |
| `modis.ba.poly.2020` | 829        | 70,074,089 | `58c213f88d59c30fe744b4fad648037319bb7c8a442296e13c7e7f144885a265` |
| `modis.ba.poly.2021` | 748        | 2,204,641  | `cfe9947401921414586130a3635d2233923e76fa6c967b4108226d2eee9f2f23` |
| `modis.ba.poly.2022` | 1811       | 6,349,184  | `36fac8b72715701124503e8cf14337f6a12f95ab7b8d14d43cd59cbf5e30fbfe` |
| `modis.ba.poly.2023` | 649        | 3,110,893  | `25ebfe601a4c336e26b558fe68a77959b3f4f10f1b62df0933342c1eb4bc5a02` |
| `modis.ba.poly.2024` | 2448       | 10,853,133 | `bdbb5b4cd72bf7708d99ad5d24387bc9a2f35de9a7a6ce203a9d8a8d3491d936` |
| `modis.ba.poly.2025` | 2477       | 18,250,751 | `2885051223af3d91f77b87ac9e691170ea713d2fd2e71c1d98d9ba377ad3dab5` |

Contents: five ranked candidates each for S1, S2, S3 and S6.

- **S1** — border straddlers and cross-border pairs, nearest Slavyanka first. Top: 239071
  Sandanski 2024-08-19, then 236136 Achladochori/Serres 2024-07-19..21.
- **S2** — touching Haskovo/Yambol pairs with overlapping dates, e.g. 41712 Elhovo + 41713
  Topolovgrad, 2020-08-07..10.
- **S3** — AGRIAREAS ≥ 95 %. Top: 210963 Topolovgrad 2022-09-29, 327 ha.
- **S6** — ≥ 1000 ha mapped over ≥ 48 h. Top: 233724 Svilengrad 2024-07-13..16, 8124 ha.
  No S6 candidate has a reignition perimeter within 3 km / 14 d.

S4 and S5 are recorded as `no_fitting_fire`, because neither leaves a burnt area.
`availability.json` and S7–S16 are recorded as out of scope.

**History**

- 2026-10-10 — entry opened (TASKS D5). Six layers fetched and hashed, and the selection written. Which candidate to use for each scenario is still open (founder).

### DS-7 — ESA WorldCover 2021 v200 land-cover shares, 0.005° (fetched 2026-10-10)

The land-cover half of TASKS D10. It holds the WorldCover 10 m class shares over the polling
box, aggregated to 0.005° cells (60 × 60 source pixels, about 0.3 ha per source pixel). It is
the land-cover input that A6's `likely_agri_burn` (≥ 70 % WorldCover 40) and S3 are written
against. It is a cited input, not a fit corpus.

| Field     | Value |
| --------- | ----- |
| Plan      | `pnpm run geodata:worldcover` — `infra/geodata/worldcover.ts` (pure TIFF/IFD parse, deflate block decode, tile selection, accumulation, largest-remainder quantization, lookups) + `worldcover-cli.ts` (fetch, cache in `data/worldcover-cache/`, write). `--refresh` refetches. No native dependencies (`node:zlib` only). |
| Identity  | format `fire-watch/worldcover-landcover@1` · version `worldcover_2021_v200_0p005` · grid index sha256 `eeb5074b…2f5b` · the 14 source tiles below · product sha256 `e3760600f7710650adc598a4ccb76e78efd677e192c1ed31ba08cd755fdb31bb` |
| Source    | ESA WorldCover 10 m 2021 v200 (doi:10.5281/zenodo.7254221), AWS Open Data bucket `esa-worldcover`: `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_<TILE>_Map.tif`; grid `…/v200/2021/esa_worldcover_grid.geojson`; fetched 2026-10-10 18:47–19:01Z |
| Area      | bbox W20 S39 E31 N46 (`polling_bbox_v1`, read from `server/src/core/config/polling-bbox.ts` at run time; a unit test guards the parse). The grid is 2200 cols × 1400 rows. Tile N42E030 does not exist (sea), and its 120,000 cells are all `no_data`. |
| Product   | `data/worldcover-cache/worldcover-landcover-worldcover_2021_v200_0p005.bin` — 36,960,000 B, **not committed** (git-ignored cache). The layout is uint8, cell-major, `byte[(row * 2200 + col) * 12 + plane]`, where planes are classes 0, 10, 20 … 95, 100. Each cell's shares sum to 250 (largest remainder, ties to the lower plane). Row 0 is the northern edge. |
| Asset     | `server/fixtures/worldcover-landcover.json` — 10,351 B, committed. It is the manifest: tile URLs, bytes and sha256s, the product sha256, box-wide shares, and the D5 S3 cross-check. Rebuilding with the same tiles reproduces the product sha256. |
| Contents  | Box-wide shares: tree cover 34.6 %, cropland 23.9 %, grassland 16.0 %, permanent water 14.0 %, no data 8.1 %, built-up 1.8 %, shrubland 0.7 %, herbaceous wetland 0.7 %, bare/sparse 0.3 %. |
| Licence   | CC BY 4.0 — "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium" (`docs/licenses/esa-worldcover.md`; DATA-SOURCES attribution row 26, rendered on `/credits` since V2-F4) |
| Consumers | the event-detail land-cover note (V2-F4), through the web grid below. The D5 S3 cross-check reads it (in the asset). Expected: A6 `likely_agri_burn`, S3's real-data cut, and D10's mask-data half. |
| Web grid  | `web/src/assets/geodata/landcover.json` — version `worldcover_2021_v200_0p005_web_0p02_s10`, 619,877 B raw / ~154 KB gzip, committed. `pnpm run geodata:landcover-web` (`infra/geodata/landcover-web.ts` + `-cli.ts`) checks the product sha256 against the manifest, pools 4 × 4 product cells into 0.02° cells (550 × 350), folds the 11 classes into eight groups (tree, shrub, grass, crop, built, bare, water, wetland; no data dropped), and quantizes each cell to tenths (largest remainder). Rows are run-length encoded over a palette of 2,455 distinct mixes; 21,932 of 192,500 cells are empty (sea, the missing N42E030 tile). Fetched by the browser the first time an event is opened (CI-12 `ON_DEMAND_DATA`). |
| Refresh   | proposed: re-derive only when ESA publishes a new epoch, never mid-season (founder call). A new epoch or a different cell size is a new version string and a new entry. |

| Tile      | Bytes      | sha256                                                             |
| --------- | ---------- | ------------------------------------------------------------------ |
| `N39E018` | 60,148,624 | `221cd99d48e0066bae1df97c3221f2fa6e02fc3e38122d8aedb9726dc20915cf` |
| `N39E021` | 87,399,010 | `ab3f8cd2b984deb530e53100ab97ec7e4801e3a3b96ebb3bb764332bb64fcf30` |
| `N39E024` | 55,602,696 | `4b4b07af608fdac2c0b632a00e65a6bb64f0a024aa5ade38d8b7351a2cb69b5d` |
| `N39E027` | 75,565,146 | `6a27dcbc962e87a39fff839594b1a70c2e7ac1e8b5228c6031a32b1334f49831` |
| `N39E030` | 72,981,441 | `6983e9f66fcd8685f1dd161cb304bb0530f05a879fee8be95c33a474b429ffaf` |
| `N42E018` | 92,152,214 | `29dc9f517b44e00c705d210bd9e3d50dc90edffa69dacf19285af717576bfa0c` |
| `N42E021` | 84,628,979 | `abd79b6b7ded84268d43cf5fcd320e391397415c5983a677db64578efa76aa6b` |
| `N42E024` | 73,278,657 | `89148a8977fd7ca35f1b89a7f49f659156a4ec0cb813630d5f58ba03246348f4` |
| `N42E027` | 27,924,603 | `19bd911232adccdb06bf7a05e2d356a454f40dd35fa6ad3fe1fe9da28374dc12` |
| `N45E018` | 75,430,355 | `d793f4cf323d43d7b215fa4dae16d3fe72dea7511d43cff5e33f405e9562836f` |
| `N45E021` | 77,098,975 | `4581a97c5437058df44f36a679c2f9d2d16d95943ea57ecd7b3189f34e0330f1` |
| `N45E024` | 78,606,123 | `2ae062010910ae45e78832849f1cb879d43357357e7a3c705d51c8742181d48b` |
| `N45E027` | 78,839,197 | `f7aadc9d33e0048f97adc49aa7a85dceeb1b2ad7ef0b739eb14ab2eae6cabbc7` |
| `N45E030` | 38,379,267 | `b22d7fc49f983e5d31085cca14aa4cedd890d04bb760d71ff14a64bf5cf06562` |

Caveats: 2021 is a single epoch. WorldCover cropland (40) is arable land, while pasture and
mixed farmland mostly read as grassland (30), so EFFIS AGRIAREAS (CORINE-based) and
WorldCover cropland measure different things. Under a small perimeter, a 0.005° cell mixes
in the land around it.

**History**

- 2026-10-10 — entry opened (TASKS D10, land-cover half). Fourteen tiles fetched and hashed, the product built, and the D5 S3 cross-check written into the asset. No S3 candidate reaches A6's 70 % cropland (TASKS D5 note). The cell size, the refresh rule and the runtime form (cache `.bin` or a committed lookup) are still open (founder).
- 2026-10-24 — V2-F4: first runtime consumer. A committed 0.02° web grid (above) feeds the event-detail land-cover note, client-side; no migration. The 0.02° cell and the tenths are proposals (founder): 0.01° cells cost ~579 KB gzip, 5 % steps ~249 KB.

### DS-8 — EEA Natura 2000 sites, release 2024 (fetched 2026-10-24)

The protected-site layer and event-detail note (V2-F1). A context input, not a fitted one:
nothing is scored against it.

| Field     | Value |
| --------- | ----- |
| Plan      | `pnpm run geodata:natura2000` — `infra/geodata/natura2000.ts` (pure transform: bbox clip, ring preparation, Douglas–Peucker simplification, 1e-3° quantisation, delta encoding) + `natura2000-cli.ts` (paged GeoJSON fetch from the EEA map service, cache in `data/natura2000-cache/`, write). `--refresh` refetches. |
| Identity  | format `fire-watch/natura2000@1` · version `natura2000_2024` · release date 2025-01-25 · fetched pages sha256 `769f455c7c2212d475c2584a76ded6ba4e5c2d02c2d3ac8539e7ec0b6351c680` |
| Source    | `https://bio.discomap.eea.europa.eu/arcgis/rest/services/ProtectedSites/Natura2000Sites/MapServer/0` (dataset page `https://www.eea.europa.eu/data-and-maps/data/natura-12`) |
| Area      | bbox W20 S39 E31 N46 (the served box). Only Bulgaria, Greece and Romania have sites in it. |
| Contents  | 847 sites: SPA 298, SCI 522, both 27. Dropped: 219 small parts, 651 holes (a hole in a site counts as the site). Code, name and type only. |
| Asset     | `web/src/assets/geodata/natura2000.json` — 608,324 B raw, 195,765 B gzip -9; lazy (`ON_DEMAND_DATA` in `web/budgets/bundle-budgets.ts`) |
| Licence   | CC BY 4.0 — EEA legal notice (`docs/licenses/eea-natura2000.md`; DATA-SOURCES attribution row 27) |
| Consumers | web event-detail note (`protectedSiteRelation`, inside or within 5 km) · Layers-panel protected-sites layer (`ov=natura`) |
| Refresh   | proposed: once a year, after the EEA publishes the next release (founder call). A new release is a new version string and a new DS-8.n line. |

**History**

- 2026-10-24 — entry opened with release 2024 (V2-F1).
