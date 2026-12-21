# Six-hour worker soak · 21 December 2026

**R5-ARCH-9 passed for the seven default loops.** The worker peaked at
10 of 20 budgeted connections. All 36 ingest runs entered
the locked body, with zero observed overlaps. No cycle failed or exceeded its
interval. Worker RSS settled after rising during the first four hours.

## Workload

Run at `a0aec6b` from 2026-12-21T06:12:49.354Z to 2026-12-21T12:12:49.492Z
(21600.04 seconds, exit code 0). The harness migrated a disposable
PostgreSQL 16.4 / PostGIS 3.4.3 instance (`imresamu/postgis:16-3.4`).
A loopback server answered 108 keyless requests using the J1 VIIRS sample
with updated acquisition times and satellite identifiers. Postgres contained
108 ingest batches and 756 detections at shutdown.

| Loop | Interval (s) | Runs | Longest (ms) | Failures | Overruns |
| --- | ---: | ---: | ---: | ---: | ---: |
| `ingest` | 600 | 36 | 56 | 0 | 0 |
| `identity` | 60 | 360 | 137 | 0 | 0 |
| `fire_outlines` | 60 | 360 | 115 | 0 | 0 |
| `lag_histograms` | 3600 | 6 | 52 | 0 | 0 |
| `monitors` | 60 | 360 | 49 | 0 | 0 |
| `qa_weekly_report` | 3600 | 6 | 33 | 0 | 0 |
| `erasure_purge` | 86400 | 1 | 27 | 0 | 0 |

The final cumulative event-loop p99 delay above the 20 ms sampling resolution
was 2.12 ms. Peak connection counts come from worker pool events.
The parent process and its database inspection client are outside this budget.

## Worker memory

The probe captured 720 samples every 30 seconds and at shutdown.
The longest gap was 30.02 seconds. The table groups samples by
elapsed hour and uses the upper middle reading for even sample counts.

| Hour | Samples | Minimum MiB | Median MiB | Maximum MiB |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 120 | 50.95 | 78.50 | 118.16 |
| 2 | 120 | 66.02 | 84.12 | 95.59 |
| 3 | 120 | 70.56 | 87.03 | 100.05 |
| 4 | 119 | 70.69 | 96.39 | 100.86 |
| 5 | 120 | 74.92 | 97.39 | 100.17 |
| 6 | 121 | 64.81 | 96.80 | 103.05 |

The harness compares equal sample windows, skipping the first sixth for warm-up.
The early median was 84.12 MiB and the final median was 96.80 MiB.
The last three hourly medians stayed within 2 MiB of each other and the peak
of 118.16 MiB occurred in the first hour. This supports a plateau over
the observed period. A longer run with additional feeds could behave differently.

## Repeat before the first host deployment

With dependencies installed and Docker available, run the following from the
repository root. The default duration is 21,600 seconds.

```sh
pnpm --filter '@fire-watch/server...' run build
FIRE_WATCH_PG_IMAGE=imresamu/postgis:16-3.4 node scripts/worker-soak.mjs
```

Only ingest exercised the locked-run probe. Alert evaluation and dispatch were
disabled. The daily purge ran once. This local run leaves the separate R5-SRE-9
24-hour host rehearsal and its pool-wait measurements open.
