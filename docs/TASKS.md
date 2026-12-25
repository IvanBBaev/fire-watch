# Task register — small, independently executable work items

*Status: working backlog. Derived from the ADRs, `IMPLEMENTATION-PLAN.md`, and the
amendment plans in `reviews/13-second-round-audit.md` §3 and
`reviews/14-corner-cases.md`. The ADRs and `GATES.md` stay authoritative — a task
never overrides them; if executing a task would contradict an ADR, stop and flag
instead of writing.*

<!-- release-progress:begin -->
## Release progress (Opus 5.5 hours)

> The summary is generated from the ledger below by `scripts/release-progress.mjs`.
> Unit: wall-clock hours of one autonomous Opus 5.5 session at this project's gate standard.

Release target: `public launch, May 2027`. It is reached when all GATES §3 launch gates are
green and CP2 is recorded (IMPLEMENTATION-PLAN WP9). Current version: `0.0.0`.

<!-- release-summary:begin -->

| Signal | Value |
|---|---|
| Built | **75.3 %** (462.8 of 615.0 h) |
| Proven on host | **0.0 %** (0.0 of 615.0 h) |
| Founder-accepted | **0.0 %** (0.0 of 615.0 h) |
| Not built | 9.1 h open, 90.6 h blocked-external, 52.5 h blocked-owner |
| Release tasks | 210: 119 done, 55 landed but unproven, 36 not landed |
| Off-release hours | V2 166 h (14 built), V3 44 h (5 built) |
| Backlog | 2 unstruck founder entries, 127 pending copy keys, 18 fit decisions |
| Main CI | [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733) success at `500a1f9` (2026-12-25) |

<!-- release-summary:end -->

- **Built** counts `done` rows. It says nothing about a host.
- **Proven on host** and **Founder-accepted** count only rows whose cell holds a date and a
  record. A dash means that no evidence is recorded.
- V2 and V3 are outside the release hours.

Calibration: C1 config digest ≈ 2–3 h, H5 SES/SNS hook ≈ 3–4 h, D7 fit machinery ≈ 6–8 h,
wave-6/7 slices ≈ 1–2 h each, map items F14–F18 ≈ 4–8 h each (WORKLOG 2026-10).

Partially built unticked tasks are split: their committed, green parts are earned in
the per-track `*-built` rows; each task's remainder is its own row. `L*` rows are
GATES §3 launch gates with no TASKS item yet.

| ID | Item | Source | Status | Est h | Proven on host | Accepted |
|---|---|---|---|---|---|---|
| A | Track A — corpus amendments A1–A23 | TASKS.md:219 | `done` | 35 | — | — |
| B | Track B — WP0 scaffolding B1–B7 | TASKS.md:445 | `done` | 22 | — | — |
| C2 | C2 — CSV validation, quarantine, anomaly breaker leg | TASKS.md:594 | `done` | 5 | — | — |
| D-done | D2, D3, D9, D12 — identity, lifecycle, score, metrics base | TASKS.md:842–1328 | `done` | 26 | — | — |
| E-done | E2, E5 — T0 snapshot path, safety banner contract | TASKS.md:1478, 1593 | `done` | 18 | — | — |
| F-done | F1–F3, F5–F7, F9 — map frontend, a11y, keyless FIRMS | TASKS.md:1676–1970 | `done` | 42 | — | — |
| G-done | G2, G4 — real Protomaps tiles + glyphs, style registry | TASKS.md:2049, 2070 | `done` | 8.5 | — | — |
| H-done | H1–H3, H6 — alert engine, live evaluation, banner contract | TASKS.md:2142–2336 | `done` | 36 | — | — |
| B-built | Built, committed and green parts of unticked B8, B9 | TASKS.md Track B status notes | `done` | 10.6 | — | — |
| C-built | Built, committed and green parts of unticked C1, C3, C3a, C4, C5, C6, C7, C8, C9 | TASKS.md Track C status notes | `done` | 40.1 | — | — |
| D-built | Built, committed and green parts of unticked D1, D4, D5, D6, D7, D8, D10 | TASKS.md Track D status notes | `done` | 43.3 | — | — |
| E-built | Built, committed and green parts of unticked E1, E3, E4, E6 | TASKS.md Track E status notes | `done` | 20.5 | — | — |
| F-built | Built, committed and green parts of unticked F4, F8, F10, F11, F12, F13, F14, F15, F16, F17, F18 | TASKS.md Track F status notes | `done` | 52.6 | — | — |
| G-built | Built, committed and green parts of unticked G1, G3, G5, G6 | TASKS.md Track G status notes | `done` | 15.1 | — | — |
| H-built | Built, committed and green parts of unticked H4, H5, H7, H8 | TASKS.md Track H status notes | `done` | 17 | — | — |
| I-built | Built, committed and green parts of unticked I1, I2, I3, I4, I5, I6, I7 | TASKS.md Track I status notes | `done` | 30 | — | — |
| J-built | Built, committed and green parts of unticked J1, J2, J3, J4, J5 | TASKS.md Track J status notes | `done` | 16.5 | — | — |
| K-built | Built, committed and green parts of unticked K2 | TASKS.md Track K status notes | `done` | 4.2 | — | — |
| L-built | Built, committed and green parts of L14 (constellation replay machinery, `pnpm constellation-replay`), L15 (docs/EDITORIAL-STANDARD.md draft, curated-statement rules in contracts, staff curation routes + `/staff/curation` form with two-person approval, `pnpm curation-rehearsal` + Postgres rehearsal test) and L16 (accessibility statement draft, AT protocol in docs/accessibility/, axe-core sweep) | GATES.md §3 L-14, L-15, L-16 | `done` | 13.5 | — | — |
| B8 | B8 remainder: real archive download — FIRMS MAP_KEY + archive host | TASKS.md:522 | `blocked-external` | 0.7 | — | — |
| B9 | B9 remainder: first real VM run — Hetzner account (host delivery verified locally in B9-F1) | TASKS.md:533 | `blocked-external` | 0.8 | — | — |
| C1 | C1 remainder: run on deployed VM — MAP_KEY + VM | TASKS.md:549 | `blocked-external` | 0.2 | — | — |
| C3 | C3 remainder: real LSA SAF GEO ingest — EUMETSAT/LSA SAF credentials | TASKS.md:599 | `blocked-external` | 2.7 | — | — |
| C3a | C3a remainder: real LSA-502 granule + worker wiring — LSA SAF credentials | TASKS.md:610 | `blocked-external` | 1.3 | — | — |
| C4 | C4 remainder: VM recording run, serve TTL, healthchecks slug — VM + hc account | TASKS.md:618 | `blocked-external` | 0.8 | — | — |
| C5 | C5 remainder: monitoring accounts and WAL lag (approval sweep built) — host + accounts (thresholds decided 2026-10-30) | TASKS.md:633 | `blocked-external` | 1.4 | — | — |
| C6 | C6 remainder: scratch-VM restore, R2, second copy — R2 + host; founder retention | TASKS.md:651 | `blocked-external` | 2.3 | — | — |
| C7 | C7 remainder: dry-run on a real backfill month — needs B8 data | TASKS.md:674 | `blocked-external` | 0.4 | — | — |
| C8 | C8 remainder: EFFIS/EUMETSAT licence text — Data Store registration; founder wording | TASKS.md:694 | `blocked-external` | 0.6 | — | — |
| C9 | C9 remainder: week-one parity run — host + MAP_KEY; founder tolerances | TASKS.md:775 | `blocked-external` | 1 | — | — |
| D1 | D1 remainder: fixture half — D5 fixtures; the 19 decisions ruled 2026-10-30 (data-policy D1-a..h) | TASKS.md:792 | `blocked-owner` | 1.2 | — | — |
| D4 | D4 remainder: WP1 validation on real arrival times — live data | TASKS.md:887 | `blocked-external` | 0.8 | — | — |
| D5 | D5 remainder: recut S1/S2/S6 to the picked candidates (data-policy D5), S3/S4 — measured lag | TASKS.md:950 | `blocked-owner` | 3 | — | — |
| D6 | D6 remainder: English withdrawal draft implemented, localization and review pending | TASKS.md FD-6 | `blocked-owner` | 0.7 | — | — |
| D7 | D7 remainder: real fit run, commit clustering_params_v2 — DS-1/DS-3 data (FIT_DECISIONS ratified 2026-10-30) | TASKS.md:1149 | `blocked-external` | 2.5 | — | — |
| D8 | D8 remainder: shadow-PCR, real weekly report — EFFIS perimeters + live season | TASKS.md:1189 | `blocked-external` | 1.4 | — | — |
| D10 | D10 remainder: CORINE, ERA5 cloud join, runtime consumer — CORINE/CDS accounts | TASKS.md:1310 | `blocked-external` | 7.2 | — | — |
| E1 | E1 remainder: final verification + tick (no blocker) | TASKS.md:1424 | `done` | 0.4 | — | — |
| E3 | E3 remainder: bucket/hostname/token, frozen-ingest check — R2/Cloudflare account | TASKS.md:1541 | `blocked-external` | 1 | — | — |
| E4 | E4 remainder: fleet observation in staging — staging host | TASKS.md:1556 | `blocked-external` | 0.8 | — | — |
| E6 | E6 remainder: staging + real R2 failover run — staging + R2 | TASKS.md:1652 | `blocked-external` | 1.4 | — | — |
| F4 | F4 remainder: none — thresholds armed, copy cleared 2026-10-30 (thresholds-ops F4) | TASKS.md:1772 | `done` | 0.8 | — | — |
| F8 | F8 remainder: real-basemap timing — G1 tile host | TASKS.md:1962 | `blocked-external` | 1 | — | — |
| F10 | F10 remainder: none for copy — keys cleared 2026-10-30 (copy C-REG) | TASKS.md:1978 | `done` | 0.5 | — | — |
| F11 | F11 remainder: none — EFFIS six classes, imagery in panel, keys cleared 2026-10-30 (copy C-FWI, C-F11) | TASKS.md:1984 | `done` | 0.9 | — | — |
| F12 | F12 remainder: none — ON_DEMAND_DATA ratified, keys cleared 2026-10-30 | TASKS.md:1991 | `done` | 0.5 | — | — |
| F13 | F13 remainder: none for copy — cleared 2026-10-30 (copy C-F13) | TASKS.md:1998 | `done` | 0.4 | — | — |
| F14 | F14 remainder: none — ramp ratified, keys cleared 2026-10-30 | TASKS.md:2004 | `done` | 0.5 | — | — |
| F15 | F15 remainder: CelesTrak commercial-use terms — lawyer (keys and thresholds settled 2026-10-30) | TASKS.md:2011 | `blocked-external` | 0.6 | — | — |
| F16 | F16 remainder: S3 — annotate policy v3 implemented 2026-10-30 (data-policy F16-1..7); mask refresh sign-off is owner | TASKS.md:2018 | `blocked-owner` | 0.7 | — | — |
| F17 | F17 remainder: none — okta 25/75 ratified, keys cleared 2026-10-30 | TASKS.md:2028 | `done` | 0.5 | — | — |
| F18 | F18 remainder: real LFL lightning product — EUMETSAT account | TASKS.md:2034 | `blocked-external` | 1.1 | — | — |
| G1 | G1 remainder: tile upload + full tiers — R2 bucket / tile host | TASKS.md:2046 | `blocked-external` | 1.8 | — | — |
| G3 | G3 remainder: hosted DEM — DEM host; founder mirror location | TASKS.md:2053 | `blocked-external` | 1.3 | — | — |
| G5 | G5 remainder: licence checks for Copernicus/OSM/OpenFreeMap/Terrarium/Protomaps (copy C-G5a..c) | TASKS.md:2089 | `blocked-external` | 0.6 | — | — |
| G6 | G6 remainder: usage.json writer, tile endpoint — imagery provider key; owner sets the ceiling env (rule decided 2026-10-30) | TASKS.md:2111 | `blocked-external` | 1.3 | — | — |
| H4 | H4 remainder: fixtures, rehearsal — staging; approval surface (floor armed 2026-10-30) | TASKS.md:2263 | `blocked-external` | 2.3 | — | — |
| H5 | H5 remainder: L-5 physical-device test — VAPID keys + device (human act) | TASKS.md:2300 | `blocked-external` | 0.3 | — | — |
| H7 | H7 owner explanation route (FD-1) | TASKS.md §H7 | `done` | 2.4 | — | — |
| H8 | H8 remainder: nightly shadow report in staging — staging host | TASKS.md:2363 | `blocked-external` | 1 | — | — |
| I1 | I1 remainder: OAuth, staff accounts, audit (mail sender/domain still founder; staff pure rules, staff storage, audit log and incident log (migration 026) WebAuthn (migration 027) and staff sessions, key removal and member changes (migration 029), TOTP sign-in, TOTP removal, wrong-code cap and off-boarding (migration 030), TOTP enrollment and the TOTP keyring env (migration 031) built 2026-10-22; re-admission of an off-boarded member built 2026-10-27) | TASKS.md:2382 | `open` | 6.3 | — | — |
| I2 | I2 remainder: polygon edit, matcher — ЕООД before first stored zone (L-10) | TASKS.md:2395 | `blocked-owner` | 1.4 | — | — |
| I3 | I3 remainder: delivery activation and Telegram bot wiring — founder bot identity + token | TASKS.md:2410 | `blocked-owner` | 2.5 | — | — |
| I4 | I4 remainder: staging erasure drill; erasure-ledger retention — counsel (retentions armed 2026-10-30) | TASKS.md:2427 | `blocked-external` | 0.8 | — | — |
| I5 | I5 remainder: 29 keys, legal review — lawyer + controller entity | TASKS.md:2469 | `blocked-owner` | 1 | — | — |
| I6 | I6 remainder: sign-offs — lawyer, signed DPAs, ЕООД, DPO | TASKS.md:2484 | `blocked-owner` | 2.5 | — | — |
| I7 | I7 remainder: staging drill run — staging host | TASKS.md:2500 | `blocked-external` | 0.6 | — | — |
| J1 | J1 remainder: synthetic canary probe off-box (thresholds armed 2026-10-30); meta-alert route built 2026-10-22 | TASKS.md:2506 | `open` | 2.8 | — | — |
| J2 | J2 remainder: real RTO runs — staging + R2 | TASKS.md:2517 | `blocked-external` | 0.8 | — | — |
| J3 | J3 remainder: season-tested runbook revision — season experience | TASKS.md:2522 | `blocked-external` | 1.2 | — | — |
| J4 | J4 remainder: run the deploy workflow with production host settings | TASKS.md:2532 | `blocked-external` | 1.8 | — | — |
| J5 | J5 remainder: status hosting, DNS/DMARC — real domain + status host | TASKS.md:2542 | `blocked-external` | 2 | — | — |
| K2 | K2 remainder: staging behind Cloudflare, measured baseline — staging + CF + generators | TASKS.md:2550 | `blocked-external` | 2.8 | — | — |
| D11 | CP1 evaluation run and dated report | TASKS.md:1325 | `blocked-external` | 8 | — | — |
| H9 | Live shadow Mar–Apr 2027 + staged enablement | TASKS.md:2375 | `blocked-external` | 12 | — | — |
| K1 | Beta ≥ 500 users + CP2 instrumentation | TASKS.md:2548 | `blocked-owner` | 17 | — | — |
| K3 | Launch checklist: fire drill L-11, legal L-10, Galileo | TASKS.md:2564 | `blocked-owner` | 10 | — | — |
| K4 | Public launch (pre-season, May 2027) | TASKS.md:2566 | `blocked-owner` | 5 | — | — |
| L4 | Per-season kill-switch rehearsal (no own task) | GATES.md §3 L-4 | `blocked-external` | 4 | — | — |
| L6 | SES production-quota raise (human act) | GATES.md §3 L-6 | `blocked-owner` | 1 | — | — |
| L7 | Correctness metrics as a launch gate (no own task) | GATES.md §3 L-7 | `blocked-external` | 4 | — | — |
| L13 | v1 score calibration: ECE ≤ 0.07, Platt, bucket thresholds | GATES.md §3 L-13 | `blocked-external` | 8 | — | — |
| L14 | L14 remainder: real reduced-stream run on DS-1/DS-3 + NOAA-21/SLSTR archive entries — data (NOAA-20 proxy ruled 2026-10-30, data-policy L14) | GATES.md §3 L-14 | `blocked-external` | 2 | — | — |
| L15 | L15 remainder: founder sign-off of EDITORIAL-STANDARD.md (Bulgarian normative labels + correction copy, T2-alone rule, life_safety_relay/push, capture storage, quotation licence, named curator + second reviewer), staff host/cookie + mail sender so the routes register in api.ts, public rendering + machine-state reversion, staging rehearsal with two real people (L-17 profile) | GATES.md §3 L-15 | `blocked-owner` | 4 | — | — |
| L16 | L16 remainder: dated manual AT pass M-1..M-3 (human), WCAG 2.1/2.2 choice + statement legal sign-off + reporting address (founder), CI-16 parity, alert-path items (statement draft /accessibility, protocol docs/accessibility/, axe-core e2e sweep built 2026-10-22) | GATES.md §3 L-16 | `blocked-owner` | 2.5 | — | — |
| L17 | Restore-proven single deploy path (no own task) | GATES.md §3 L-17 | `blocked-external` | 4 | — | — |

### History
- 2026-10-13 `fb97640` — 71.9 %, 172.6 h left (first run; baseline 50/109 TASKS ticked plus built parts of the unticked; 8 GATES §3 launch gates without a TASKS item added as L-rows)
- 2026-12-21 `30e2e1d` — 75.3 %, 152.2 h left (+3.4 pp, 20.4 h less). Recomputed existing E1, F-track and H7 credits. D6 awaits withdrawal review. Estimates unchanged.
<!-- release-progress:end -->

## 0. Execution contract (read first, applies to every task)

Each task is written so a single agent can execute it in one session with no
context beyond this file and the task's **Spec** pointers.

1. **Read only the Spec inputs; write only the Writes targets.** If a task seems to
   require touching another file, that is a scope error — flag it, don't do it.
2. **Everything written to files is English** (code, docs, comments, commit
   messages). Bulgarian appears only inside user-facing copy strings explicitly
   marked BG (e.g. GLOSSARY wording tables).
3. **Same-file serialization:** tasks that share a Writes target are grouped under
   one heading and must run one at a time, in the listed order. Tasks in different
   groups are safe to run in parallel.
4. **Never `git commit`/`git push`** unless the dispatching human asks. When the
   repo is first initialized (task B1), AI-harness exclusions go into
   `.git/info/exclude` before anything else.
5. **Done means checked:** on completion, tick the task's checkbox in this file and
   append a short entry to `WORKLOG.md` (worklog format). `[~]` means that code has
   landed on `main` but "Done when" is not yet demonstrated. It is not done.
6. **Acceptance is testable:** every task has a **Done when** — if you cannot
   demonstrate it, the task is not done.
7. Track A tasks *apply* the recommendations of reviews 13/14 to the corpus.
   Dispatching a Track A task constitutes sign-off for that amendment; the review
   text is the spec, the ADR gets the normative wording.
8. **Integrated means committed and green.** No session ends with more than one task of
   unintegrated work. At session end the agent prepares the commit series and asks; the
   dispatching human answers. Work that is not on `main` with CI green is not done, whatever
   the checkbox says. "Green" means the GitHub CI run on the pushed commit, not a local run.
   *(Adopted 2026-10-30, `docs/decisions/founder-2026-10-30/governance-product.md` GP-3.)*

**Spec shorthand:** `13 §3.1(5)` = review 13, amendment plan §3.1 item 5.
`14 H3` = review 14, finding H3. `IP` = `IMPLEMENTATION-PLAN.md`.

## 1. Dispatch waves

| Wave | When | Tasks | Precondition |
|---|---|---|---|
| 1 | Now (docs only) | all Track A | none — repo not even needed |
| 2 | WP0, Aug 2026 | Track B | git init; wave 1 items A1–A2, A10, A20 done |
| 3 | WP1, Aug–Sep 2026 | Track C | B1–B5 done |
| 4 | WP2, Sep–Oct 2026 | Track D | C1 recording; fixtures gate per CI-1 (as re-scoped by A1) |
| 5 | WP3/WP4, Nov 2026–Jan 2027 | Tracks E, F | D-track events exist |
| 6 | WP5–WP7, Dec 2026–Mar 2027 | Tracks G, H, I | E1 contracts frozen |
| 7 | WP8/WP9, continuous → May 2027 | Tracks J, K | per GATES §3 |

**Paused (2026-10-30):** no new Track D item is dispatched until a provisioned host records
live detections (`docs/decisions/founder-2026-10-30/governance-product.md` GP-6); finishing an item already in flight is allowed. Track V2 and V3
are frozen until v1 has run seven days on a host, and their B2B items until CP2 (`docs/decisions/founder-2026-10-30/round5.md`
R5-1, R5-6). The business is paused from 2026-10-31 after the CP1 miss (GATES §4).

**Not agent-delegable (founder actions, kept visible so they don't vanish):**
~~Eurostars skip/go decision by 1 Sep 2026~~ (lapsed, recorded as skip: GP-12); external account
registrations incl. FIRMS MAP_KEY and FireSat Early Adopter
(`EXTERNAL-ACCOUNTS.md`); 3–5 volunteer-formation duty-officer interviews in
Q4 2026; Bulgarian lawyer engagement / ЕООД formation / EUTM filing (Wave-2 legal);
T-approver nomination; Project Galileo + Mapbox community applications; news-log
curation (~30 min/week from WP1).

**Pending founder decisions (review 20 §7 Q3 — one line each: decision → who asked,
when deferred → due; struck through or moved to the WORKLOG when taken):**

*2026-10-30 — the founder delegated every decision analysis can settle. The records are in
`docs/decisions/founder-2026-10-30/` (one file per domain); each struck line names its row.*

[Decision batch 1](decisions/batches/2026-11-02.md) reconciles the overdue
items below with review 26 Q1–Q7. Q1 and Q3 follow R5-1, R5-6 and R5-2.
Q2 still needs Day 0 evidence. Q4 to Q7 were decided on 2026-12-24 under the founder's
second delegation ([records](decisions/founder-2026-12-24/)). [Batch procedure](decisions/batches/README.md).

- ~~ADR-002 A2.3(3)'s FER exclusion contradicts itself: removing the 14-day
  unobservability closures from the numerator **only**, while leaving them in the
  denominator, *lowers* FER — the flattery the same sentence forbids. Implemented as the
  intent (the class leaves the whole population, excluded ids enumerated); the literal
  reading is one version bump away behind `fer.excludeUnobservableClosures` → D8,
  2026-09-03 → before the CP1 protocol, which grades FER.~~ → **decided 2026-10-30**: population reading, both numerator and denominator, excluded ids enumerated (data-policy ADR-002 A2.3(3)).
- ~~Whether review 11 §3.5's worked-examples table is corrected in place or left standing
  under its errata blockquote — four arithmetic defects across the five rows, none of
  which touch the formula and none of which move a bucket. Correcting a review's own
  table is a founder's edit → D12, 2026-09-03 → before D7's refit, which would otherwise
  be checked against a table that does not reproduce.~~ → **decided 2026-10-30**: original kept, corrected table appended under a ruling blockquote (data-policy Review 11 §3.5).
- ~~User-data cap for `infra/cloud-init.yaml` (slim the contract vs pre-signed
  `#include`) → 21 E1/Q1, 2026-09-02 → this week; nothing deploys until then.
  2026-10-10: the size half no longer blocks (gzip+base64 user_data is 22,184 of
  32,768 bytes, see B9). The open question is now only where the on-box scripts
  belong: first-boot user_data, or deploy-time delivery.~~ → **decided 2026-10-30**: deploy-time delivery from `infra/host/` with a sha256 manifest (GP-1); follow-up B9-F1.
- ~~The integration series — the founder's "commit" under rule 4 — and branch
  protection on `main` → 22 E1/Q1, 21 E5, 2026-09-02 → this week.~~ → **decided 2026-10-30**: series in dependency order, `main` protected with five required checks (GP-2); applying the protection is still owner action.
- ~~D-track pause until the host records (every unrecorded day is a row in
  23 E5's table) → 21 Q6, 2026-09-02 → this week.~~ → **decided 2026-10-30**: yes (GP-6).
- ~~Retention rule with a named owner (OPERATIONS §6.2 rule 11 says "no owner")
  → 04 §6 Q6 (July 2026), 23 E3/Q1 (2026-09-02) → September 2026.~~ → **decided 2026-10-30**: the founder role owns it; season 1 keeps everything hot, never below the DS-2 floors (thresholds-ops §6.2-11). Naming a second person for the role is still owner action.
- ~~§0 rule 8 "integrated means committed and green", and where the code-review
  standard lives → 22 E2/Q2, 2026-09-02 → September 2026.~~ → **decided 2026-10-30**: adopted as §0 rule 8; the review standard lives in `docs/ENGINEERING-PRACTICE.md` §4 (GP-3, GP-4).
- ~~CP1 protocol and its home `docs/reports/` → GATES §4; 20 Q2, 2026-09-02 →
  September 2026, before the season it grades.~~ → **decided 2026-10-30**: `docs/reports/cp1-protocol.md`, written late; CP1 missed (GP-5, `docs/reports/cp1-2026-10-31.md`).
- ~~Stopping-rule amendment for the review corpus ("grows only on a founder request
  that names the ownerless decision") → 20 Q1, 2026-09-02 → September 2026.~~ → **decided 2026-10-30**: adopted (GP-7).
- ~~Cloud-proxy wording: A19 and DATA-SOURCES §D6 say Open-Meteo `cloud_cover`, the
  code records ECMWF `tcc` → 23 E4/Q3 (with the 11 author), 2026-09-02 → before the
  CP1 protocol is written.~~ → **decided 2026-10-30**: ECMWF Open Data `tcc` is the proxy of record; DATA-SOURCES §D6/§E2 aligned (data-policy Cloud proxy).
- ~~`COVERED_AREA` stays Bulgaria + 100 km (published promise; not widened when the
  default frame moved) → WORKLOG 2026-08-26 (07, 08, ADR-005) → decided by default;
  reopen only with a product reason.~~ → **decided 2026-10-30**: confirmed (GP-26).
- The second person (curation sweep, August inbox cover, continuity file; L-11
  quietly assumes one) → 16 §6 Q4, 18 §6 Q1, 2026-08-25 → before the 2027 season.
- ~~WCAG 2.1 or 2.2 → 19 §6 Q1 vs 09 §4.3, 2026-08-25 → L-16 requires the target
  declared.~~ → **decided 2026-10-30**: WCAG 2.2 AA (GP-11).
- ~~Crowdsourced reports in the 2027 season at all → 16 §5.9, 18 §5.6.4, 2026-08-25 →
  before the work package that would ship them is dispatched.~~ → **decided 2026-10-30**: none in 2027 (GP-10).
- ~~Archive licence and deposit (publication is not backup) → 18 §6 Q2 (2026-08-25),
  23 E9/Q5 (2026-09-02) → v1, before the archive is large enough to make it expensive.~~ → **decided 2026-10-30**: CC BY 4.0 with a DOI deposit; raw FIRMS not republished (GP-8).
- ~~Turkish alert locale → 19 §6 Q2, 2026-08-25 → CP2, with reach data.~~ → **decided 2026-10-30**: deferred to CP2 (GP-9).
- ~~Eurostars skip/go → 13 §3.1(8), due 1 Sep 2026 — **past due; the outcome is not
  recorded in this file or the WORKLOG.**~~ → **decided 2026-10-30**: lapsed, recorded as skip (GP-12).
- Round 5 (reviews 24–32, 2026-10-30) — the acts every seat's critical path passes
  through; full list in `reviews/00-summary.md` round 5 and Track R5:
  - ~~Freeze V2/V3 until v1 has run a week on a host → 25 Q1, 26, 32 → this week.~~ → **decided 2026-10-30**: yes; B2B until CP2 (`docs/decisions/founder-2026-10-30/round5.md` R5-1, R5-6).
  - Protect `main` (ruleset, required CI) and enable secret scanning, push protection and
    Dependabot → 25, 27, 28 → this week; CI has been red since 2026-09-26. *Decided (GP-2);
    the command is in `docs/ENGINEERING-PRACTICE.md` — still owner action.*
  - MAP_KEY and the DS-1 backfill → 30 → by 2026-11-20 (the winter fit window). Start by
    **2026-11-15**: that date decides whether CP1′ is 18 Dec or 15 Jan (R5-2). Still owner action.
  - ~~Record CP1 as missed and date CP1′ (18 Dec vs 15 Jan) → 26, 30, 32 → before 2026-11-15.~~ → **decided 2026-10-30**: missed (`docs/reports/cp1-2026-10-31.md`); CP1′ 18 Dec if MAP_KEY + DS-1 start by 2026-11-15, else 15 Jan, on 2024 (R5-2, GATES §4). The condition was not met, so CP1′ is **2027-01-15** (GV-4).
  - Day 0 accounts (host, R2, domain, mail sender) → 26, 27 → by 2026-11-30.
  - ЕООД filing and a lawyer → 32 → by 2026-11-30; the L-10 chain is 10–14 weeks.
  - ~~Repository licence (proposed AGPL-3.0 code, CC BY 4.0 data) → 32 → by 2026-12-31.~~ → **decided 2026-10-30**: AGPL-3.0-only + CC BY 4.0 + trademark policy, applied after the dependency sweep and the lawyer's check (R5-3, R5-BIZ-5).

---

## Track A — Documentation amendments (docs only, executable now)

### Group A-GATES — `docs/GATES.md` (serial, in this order)

- [x] **A1 — Re-scope CI-1 + add S10.**
  Spec: 13 §3.1(1). Writes: `GATES.md` §1.
  Reword CI-1 so S1–S6 gate *clustering/identity* code paths (raw-capture ingest is
  gated only by schema/determinism-neutral checks); add S10 to the pre-season
  fixture list. **Done when:** CI-1 no longer blocks WP1 raw capture as written and
  S10 appears alongside S7–S9.

- [x] **A2 — CP1 shadow definitions + checkpoint hygiene.**
  Spec: 13 §3.1(2), B1. Writes: `GATES.md` §4.
  Replace CP1 criteria with shadow definitions (shadow-PCR = events created for
  ≥95% of EFFIS-confirmed ≥50 ha fires vs a synthetic zone grid; shadow-PLB =
  `available_at` → event-visible p95); require a dated one-page evaluation-protocol
  artifact; restore the "≥ 50 ha" qualifier; fix the CP2 "all three/four"
  discrepancy; define partial-miss consequences and per-criterion evidence
  artifacts for CP2/CP3. **Done when:** every CP1 criterion is computable with only
  WP1+WP2 outputs existing.

- [x] **A3 — GATES §3 launch-gate additions.**
  Spec: 13 §3.2(13). Writes: `GATES.md` §3.
  Add L-10 (legal/security launch gate), L-11 (pre-season fire drill), L-12 (season
  deploy regime + 8-checkbox deploy gate); calibration row (ECE ≤ 0.07, per-bucket
  precision); 2027-constellation replay gate (NOAA-20/21+SLSTR-only re-run passes
  §2); assign L-2 to the WP3→WP8 boundary; define the 50× load baseline.
  **Done when:** all six additions present with pass criteria.

- [x] **A4 — GATES §2 metric-scope sentences + fixture register.**
  Spec: 13 §3.4(18); 14 §5. Writes: `GATES.md` §2 + fixture list.
  Add hard-negative pairwise precision (≤20 km, ≤7 d); EFFIS-labeled population
  caveat + size stratification; per-source metrics next to the split rule; eps_geo
  exemption; fix citation (11 §9.1). Register fixtures S11–S16 from 14 §5 with
  their one-line assertions. **Done when:** S11–S16 listed with owners (S11–S12,
  S16 → WP2; S13–S14 → WP6; S15 → WP3 client suite).

### Group A-IP — `docs/IMPLEMENTATION-PLAN.md` (serial)

- [x] **A5 — Re-baseline the plan (B3 capacity fix).**
  Spec: 13 §3.1(3), B3. Writes: `IP`.
  Tier WP1's DoD (FIRMS raw capture early Sep = hard; LSA SAF/CLM/EFFIS by end
  Sep); state the hours/week baseline; publish the single-threaded winter sequence
  and the WP6 split (engine by end Feb, channels during Mar–Apr shadow); move WP5
  self-hosted tiles off the beta path (beta on OpenFreeMap, self-hosted before
  public launch); add the ordered scope-cut list + never-cut list; add recovery
  blocks (late-Dec ≥2 w, post-CP1 1 w, Oct–Nov 2027). **Done when:** the calendar
  table and WP1/WP5/WP6 sections reflect all six changes.

- [x] **A6 — WP2 scope additions.**
  Spec: 13 §3.4(17). Writes: `IP` WP2.
  Add: QA metrics harness + weekly report job; pure alert-decision function pulled
  forward; PassPredictor port + static pass-time table v0; fixture-sourcing item
  (EFFIS BA archive access, S1–S6 fire dates, `availability.json` from measured
  lag); static hot-source mask + solar seed, land-cover prep, cloud-cover join;
  FER backfill replay; minimal CP1 backfill subset with the rest explicitly
  deferred. **Done when:** WP2 lists all seven items in scope/DoD.

- [x] **A7 — WP4 scope/DoD additions (trust surfaces + a11y).**
  Spec: 13 §3.5(23). Writes: `IP` WP4.
  Add About/Methodology + "How fresh?" pages, 3-card onboarding with logged
  disclaimer, OG/share cards, education pack, list view as a11y/low-bandwidth peer
  surface, a11y criteria (200% reflow, 44 px targets, 16 px floor),
  visual-regression suite, place-name localization. **Done when:** WP4 DoD names
  each; share cards noted as CP3's embed artifact.

- [x] **A8 — WP6/WP7 scope additions.**
  Spec: 13 §3.5(24). Writes: `IP` WP6/WP7.
  Add: minimal curation tooling for officially_* states; shadow-diff machinery as
  code (`events_shadow`/`alerts_shadow`, nightly diff report, fixture-refresh
  policy); staging environment provisioned; WP7 DoD enumerates DPIA (incl.
  C-184/20), RoPA, DPAs, LIA, breach runbook with КЗЛД-72h templates, self-serve
  export, auth design cited from 05 §5.4; WP7 starts earlier than Feb 2027.
  **Done when:** all items present; staging named as an explicit deliverable.

- [x] **A9 — GTM plan lines.**
  Spec: 13 §3.5(26). Writes: `IP` (business column or WP10 section).
  Add the review-10 outreach table (WWF, НАДРБ, Meteo Balkans, regional outlets),
  funding calendar (CASSINI Q1 2027), seeding targets, north-star instrumentation
  ("alert-armed weekly users") in WP7/WP8, B2B demo decks from replays, press kit,
  moderator recruitment in WP9 DoD. **Done when:** each GTM item has a WP home.

### Group A-GLOSSARY — `docs/GLOSSARY.md` (serial)

- [x] **A10 — §1 source-id registry + uid canonicalization + intro typo.**
  Spec: 13 §3.1(5,7); 14 H3. Writes: `GLOSSARY.md` intro + §1.
  Freeze the closed v1 source-id table (canonical strings entering
  `detection_uid`; platform derived from the queried source name, never the CSV
  column; status column incl. `retired`). Add a uid-canonicalization subsection:
  exact `acq_ts_iso` shape (FIRMS `HHMM` zero-padded → `THH:MM:00Z`), 5dp rounding
  mode pinned, one product tier polled per source (NRT only — RT re-delivery with
  revised geolocation would mint duplicate uids). Fix intro "CI-10/CI-12" →
  "CI-10/CI-11". **Done when:** registry is a closed table marked frozen-v1 and
  the three canonicalization rules are explicit.

- [x] **A11 — §8 metric formulas restored.**
  Spec: 13 §3.4(19). Writes: `GLOSSARY.md` §8.
  Restore the 06 §5.1.2 formulas (PCR event-based, CER, ZAP, DAR = *Duplicate*
  Alert Rate with formula, FLR, PLB stage budgets); one canonical FER row (False
  Extinguish Rate); define "alertable event". **Done when:** every metric named in
  GATES has a formula here.

- [x] **A12 — §3/§3b/§5 copy contract completion.**
  Spec: 13 §3.5(21); 14 H1/H2 copy needs. Writes: `GLOSSARY.md` §3, new §3b, §5.
  Restore the three BG lifecycle strings verbatim from 12 §4.3 (fixed templates,
  not quoting); add §3b degraded/empty-state table (stale banner, frozen-state
  label, empty-state, cloud-fallback string from 14 H1, dual-fact re-detection
  string from 14 H2) EN+BG in CI-11 scope; specify CI-10 as banned-vocabulary
  minus the §3 negation allowlist with word-boundary + own-voice + BG morphology;
  add BG synonyms to the banned list; add H2 safety copy, agri-burn context tag,
  дка+ha both-units rule as lintable entries; add the defer-always list (road
  closures, cause attribution). **Done when:** no "—" placeholders remain in §3
  and §3b exists with ≥5 rows.

### Group A-ADR2 — `docs/decisions/002-…` (serial)

- [x] **A13 — ADR-002 amendments from review 13.**
  Spec: 13 §3.3(15). Writes: ADR-002.
  Rewrite D7 to staging → sanity checks → partition swap → month-scoped
  re-cluster (uid row-alignment is impossible); add the D1 sentence adjudicating
  dedup as intentional no-op (02 §5.3/§5.11 superseded); supersession note for the
  GEO-only fixture conflict (11 §9.4); ODbL rule (no OSM element IDs in fire-event
  records) in D1; display-window rule (48 h map / 7 d permalink) in D6.
  **Done when:** all five amendments landed as clearly-marked amendment paragraphs.

- [x] **A14 — ADR-002 lifecycle amendments from review 14.**
  Spec: 14 H1, H2, M5, minors. Writes: ADR-002 D1/D6 + config-spec appendix.
  D6: E freezes per-source; `retired` sources leave the expected-overpass set;
  14-day zero-observability fallback → `no_longer_detected` with the §3b cloud
  copy. D6 diagram: officially_* states gain the within-T_LINK re-detection →
  `active` transition (escalation, dual-fact copy). D1: mint-year note for
  `fw-<year>`. New "boundary and tie rules" appendix: GEO-attach equidistant tie →
  lowest cluster id; reignition parent = nearest centroid then oldest; `≤`
  everywhere; MODIS missing scan/track default 1.0×2.0; unclassified-fuel
  reignition window 14 d. **Done when:** the deadlock paths from 14 H1 are closed
  on paper and every tie-break in 14 M5 is pinned.

### Single-file groups (parallel-safe against each other)

- [x] **A15 — ADR-003 amendments.**
  Spec: 13 §3.5(25); 14 M1 + clock-skew minor. Writes: ADR-003.
  Add: auto T0→T1 demotion thresholds as L-2 criteria; T2 flip normative path =
  client-side supervisor with second R2 hostname; RFC 7807 + `/api/v1` +
  rate-limit/CORS conventions. From 14: invariant "every set-membership change is
  a status transition that bumps global seq — no wall-clock filters at
  snapshot-build time"; cursor-mode clients fetch a full snapshot ≥ every 10 min;
  staleness math uses server-time offset (Date header). **Done when:** all six
  landed; the seq invariant is stated as an invariant, not advice.

- [x] **A16 — ADR-004 amendments.**
  Spec: 13 §3.5(22); 14 H4, M3, M4, minors. Writes: ADR-004.
  From 13: trigger_type regains `manual` + actor_id/approver_id; outbox priority
  ordering; retention decision + pseudonymized field list; T-approver fallback;
  ingest-side breaker leg; reignition alert-type decision; zone-default
  sensitivity + quiet-hours default 22:00–07:00. From 14: zone creation seeds
  state `notified_new` (no send) for pre-existing alertable events (D3); deletion
  cancels pending outbox rows in-transaction + dispatch-time liveness re-check
  (D8); minimum zone radius ≥ 2 km vs coarsening (D8); escalation hysteresis
  (watermark rule); deterministic B-budget cutoff + deferred-sends metric;
  nearest-zone template tie-break. **Done when:** all twelve landed; 14 H4's
  seeding rule is normative in D3.

- [x] **A17 — ADR-001 minors.**
  Spec: 14 §3 minors. Writes: ADR-001.
  Glyph ranges: add Greek U+0370–03FF + Latin-Extended to A1.1's self-hosted PBF
  scope; A1.2: EFFIS proxy content sanity (content-type + non-trivial size) before
  caching as good; A1.3: quota-cliff degrade = toggle disabled via
  `/api/client-config`. **Done when:** all three present.

- [x] **A18 — DATA-SOURCES: bbox as config + FIRMS pitfalls + attribution table.**
  Spec: 14 M2; 13 lost-items (01 audit); 13 §3.6(27). Writes: `DATA-SOURCES.md`.
  Polling bbox becomes versioned config-as-data with the rule *bbox ⊇ alertable
  area buffered ≥ 2×ε_max + max zone radius*; restore the FIRMS ingestion pitfall
  table (day_range UTC-calendar trap, acq_time zero-pad, `/api/data_availability/`
  staleness alarm, satellite-code normalization); add the verbatim
  attribution-string table (incl. the Cop-DEM sentence) that WP5's CI-13 will
  assert. **Done when:** bbox has a config name + rule; pitfall table ≥4 rows;
  attribution strings verbatim.

- [x] **A19 — Weather source of record.**
  Spec: 13 §3.3(16). Writes: `DATA-SOURCES.md` + `RISKS.md` (serial with A18 on
  DATA-SOURCES).
  Reclassify Open-Meteo free tier as dev-only; ECMWF Open Data = wave-2 source of
  record (or budget $29/mo from beta); declare the Open-Meteo `cloud_cover` proxy
  sufficient for CP1; schedule the FCI/SEVIRI CLM sidecar for pre-season 2027.
  **Done when:** exactly one source of record named per weather use.

- [x] **A20 — EXTERNAL-ACCOUNTS additions.**
  Spec: 13 §3.1(4), B2. Writes: `EXTERNAL-ACCOUNTS.md`.
  Add monitoring SaaS (healthchecks.io, UptimeRobot, Grafana Cloud/Sentry,
  Twilio-later) to Wave 0/1; move Project Galileo to Wave 0/1 + Mapbox community
  application; Wave-2 rows for ЕООД, lawyer, EUTM; standing rule hardware-key 2FA
  on root-of-trust accounts; "DPA accepted?" column. **Done when:** all five
  changes present.

- [x] **A21 — README + ANALYSIS honesty fix.**
  Spec: 13 §3.1(6), C6. Writes: `README.md` line 3, `docs/ANALYSIS.md` line 3.
  "Real-time" → "Near-real-time (15 min–3 h)…"; reword invariant 2 ("never in our
  own assertive voice; the exact §3 negation strings excepted"). **Done when:**
  the word "real-time" appears nowhere unqualified in either file.

- [x] **A22 — New `docs/OPERATIONS.md` (ops ADR-006).**
  Spec: 13 §3.2(9), C2. Writes: new file `docs/OPERATIONS.md` (+ one link line in
  `docs/decisions/README.md`).
  The single largest restoration: freshness budget table (FIRMS 20/45 min, FCI
  30/60, EFFIS 26/50 h, snapshot 5/15 min) + three-leg meta-alerting +
  500-on-stale semantics; SLOs (99.9/99.5/99%) + solo-dev error-budget policy;
  RTO 2–4 h / RPO 24 h→≤15 min; backup tiers + quarterly restore drill;
  upgrade-trigger table; secrets inventory + handling model; VM class + host
  tuning as `infra/cloud-init.yaml` pointer; status page; canonical freshness
  endpoint path (resolves `/api/health/freshness` vs `/api/v1/meta/freshness`).
  **Done when:** every family listed has a table/rule, and the endpoint-path
  conflict is resolved to one canonical path.

- [x] **A23 — WP1 DoD hardening block.**
  Spec: 13 §3.3(14). Writes: `IP` WP1 (serial with Group A-IP).
  Add: monitoring/backup items (paging + nightly encrypted pg_dump to R2 — B2);
  E1-grade FIRMS CSV validation + quarantine (raw bytes retained) +
  ingest-anomaly breaker leg; sandboxed netCDF worker for LSA SAF;
  ingestion-parity monitor vs the FIRMS map in week one; `available_at` capture +
  NRT-lag histograms; licence text + date pinned into `docs/licenses/` per
  adapter; pino redaction covering MAP_KEY as URL path segment. **Done when:**
  WP1 DoD contains all seven; run after A5 (same file).

---

## Track B — WP0 scaffolding (Aug 2026)

*Landed alongside B2 and ahead of the tracks that consume them:
`packages/contracts` implements the frozen GLOSSARY §1a source-id registry and the
§1b `detection_uid` canonicalization (B4, C1 and D1 import them, never re-derive
them), and `packages/contracts/src/credits.ts` implements the DATA-SOURCES attribution table
verbatim (G5 wires CI-13 onto that registry rather than authoring a new one).*

- [x] **B1 — Repo init + hygiene.** Spec: IP WP0. Writes: repo root.
  `git init`; `.git/info/exclude` gets `CLAUDE.md`, `CLAUDE.local.md`,
  `WORKLOG.md`, `.claude/`, `docs/ai/` *before the first commit*; `.gitignore`,
  `.editorconfig`, LICENSE decision, README kept as-is. **Done when:** first
  commit contains no harness files.
- [x] **B2 — pnpm workspace + TS baseline.** Spec: IP WP0; ADR-005 D3. Needs: B1.
  `packages/contracts` (plain TypeScript, ADR-006), `server/`, `web/`; TS `strict`,
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax`; Vite 8 pinned exact. **Done when:** `pnpm -r typecheck`
  green on the empty workspace.
- [x] **B3 — CI skeleton + supply-chain hardening.** Spec: IP WP0; 13 §3.2(10).
  Needs: B2. Typecheck/lint/test/dependency-cruiser (CI-9 incl. the server import
  matrix + single-writer rule) + bundle-budget placeholder (CI-12); secret
  scanning + push protection, npm audit gate, SHA-pinned Actions, Renovate
  cool-down; CSP/security headers from first deploy config. **Done when:** CI
  green; a seeded boundary violation fails CI-9.
  *2026-11-07 — re-ticked against R5-SEC-2: the "CSP/security headers" clause was never
  built when B3 was first ticked (review 28 E-2). Now `web/public/_headers` + the Pages
  Functions shell responses carry one policy (`web/src/edge/security-headers.ts`), the
  public API answers every path with `server/src/adapters/http/security-headers.ts`, and
  `web/e2e/security-headers.e2e.ts` sweeps the CI-18 route table under the policy with
  zero violations.*
- [x] **B4 — Migration 001 (one schema owner).** Spec: 13 §3.2(11), C7; ADR-002 D1.
  Needs: B2, A10 (registry frozen first). dbmate SQL-first: `detections`,
  `fire_events`, `source_status`, `watch_zones`, alert-state, `alert_outbox`
  skeletons; append-only grants; kysely-codegen as the only type import path;
  Testcontainers-PostGIS migration up/down test. **Done when:** migrate
  up/down/up green in CI; review DDLs marked non-normative.
  *Closing note: up/down/up test green in CI since the schema wave; review DDLs
  carry non-normative markers; `src/db/types.generated.ts` + `db:codegen` script
  + CI drift gate make kysely-codegen the only type import path. The generated
  file was hand-authored to match kysely-codegen@0.20 output (no local Docker) —
  the drift gate's first CI run is the byte-for-byte proof; if it diffs, the
  gate's error message contains the one-command fix.*
  *Follow-up owned here (raised by the C1 audit): `detections` stores
  `ingest_config_version` but has no `ingest_config_digest` column, while
  `clustering_runs` carries both. A version string alone cannot prove which
  values produced a row if a config is ever edited under an unchanged version,
  so a later migration should add the column and the ingest writer should fill
  it. Not a blocker for recording detections — a blocker for explaining one of
  them in three years.*
  *2026-10-11 — closed by migration 025 (`detections.ingest_config_digest`); see
  the C1 note of the same date.*
  *2026-09-26 (wave F) — the Testcontainers image is overridable: `FIRE_WATCH_PG_IMAGE`
  (e.g. the arm64 `imresamu/postgis:16-3.4` on Apple Silicon, where the amd64-only
  `postgis/postgis:16-3.4` misses its health check under emulation) is substituted for
  every suite's pinned literal by one plugin in `vitest.config.ts`; unset, CI's image is
  unchanged. README "Running the integration suite" documents the colima invocation. The
  CI `integration` job now also fails on any skipped or todo test (JSON report check), so
  a suite that forgets to read `FIRE_WATCH_REQUIRE_DOCKER` cannot pass silently. Run on
  colima `fwtest` with the override: 23 files, 231 tests, 0 skipped; 230 passed, 1
  failed in the then-new `app/pipeline.integration.test.ts` (lifecycle tick closed 0
  events — not investigated here).*
- [x] **B5 — Determinism machinery.** Spec: 13 §3.2(12). Needs: B2.
  Virtual-clock port, fixed batch ordering `(available_at, source, lat, lon)`,
  config-as-data versioning, fixture-harness skeleton (manifest format + replay
  runner stub). **Done when:** a trivial double-run byte-diffs identical in CI.
  *Closing note: all four legs were audited as already in place (clock port,
  `(available_at, source, lat, lon)` batch ordering, `defineConfig` + FNV-1a
  digests with versions in per-row provenance, replay harness skeleton), and the
  double-run byte-identity test runs in CI.*
- [x] **B6 — Spike F-6 (feature-state on public ids).** Spec: IP WP0; ADR-005 D4.
  Needs: B2. MapLibre `promoteId` + feature-state on `fw-<year>-<base32>` ids
  (not UUIDs — 13 finding); plan B = numeric alias map. **Done when:** written
  outcome doc in `docs/spikes/`.
  *Outcome: `docs/spikes/b6-feature-state-ids.md` — decision YES; `promoteId:
  'id'` keys feature-state on public ids, UUID never leaves the store; plan B
  documented and confined to `web/src/map/**`.*
- [x] **B7 — Spike F-4 (`transformStyle` idempotence).** Spec: IP WP0; ADR-005 D4.
  Needs: B2. `LayerRegistry.apply()` idempotence across style reloads.
  **Done when:** written outcome doc in `docs/spikes/`.
  *Outcome: `docs/spikes/b7-layer-registry-idempotence.md` — both defenses
  combined: `transformStyle` merge on theme swaps + idempotent
  `applyFireLayers` on every `style.load` (which also re-pushes source data and
  re-applies feature-state).*
- [~] **B8 — FIRMS 2020–2025 SP backfill kickoff.** Spec: IP WP0 week-1. Needs: B1. Register entry: DS-1 in `docs/data/DATASETS.md` — the manifest sha256 and the first `--check` date are filled in there, not here.
  Start the download (long lead time); resumable script + integrity manifest;
  archive layout documented. **Done when:** download running unattended with
  progress logging; feeds D7.
  *Status: the machinery is in and green — plan `firms_sp_backfill_2020_2025_v1`
  (3 SP sources × 2020–2025, 666 ≤10-day chunks), resumable runner with atomic
  `.partial` writes, sha256 manifest persisted after every chunk, offline
  `--check` re-verification, CLI (`pnpm -F @fire-watch/server backfill`), and
  OPERATIONS §6.4 documents layout + start command. The download itself cannot
  start without a real FIRMS MAP_KEY and a host with the archive volume
  (EXTERNAL-ACCOUNTS) — that is all that separates this from done.*
- [~] **B9 — `infra/cloud-init.yaml` + VM provisioning script.** Spec: A22
  (OPERATIONS). Needs: B1, A22. VM class, host tuning, Postgres+PostGIS install,
  restore path stub. **Done when:** a fresh VM reaches "migrations applied" from
  one command.
  *Status: `infra/provision.sh` + `infra/README.md` are in (render → size
  preflight → create → cloud-init wait → migration verify; `--dry-run`,
  `--verify-only`, `--force-new`, restore stub deferring to C6). Blocked on a
  hard fact the preflight now catches: Hetzner caps user_data at 32,768 bytes
  and `cloud-init.yaml` renders to ~49.4 KB even minified. Needs an OPERATIONS
  §9-level decision (move embedded payloads to deploy-time delivery, or
  `#include` a pre-signed URL) plus a real Hetzner account/token for the
  end-to-end run.*
  *2026-10-10 — the size half is resolved by compression, with no deploy-time delivery change, no pre-signed URL and no new host. `provision.sh` gzips the comment-stripped document (`-9n`) and base64-encodes it onto one line. Result: 22,184 bytes against the 32,768 cap, a 10,584-byte margin (32%); raw 59,806, comment-stripped 49,449. Why this is safe: Hetzner's API takes user_data as an opaque string, and `hcloud --user-data-from-file` passes it verbatim. cloud-init's Hetzner datasource base64-decodes it (`maybe_b64decode`, `validate=True`, hence one line), and cloud-init gunzips it. Both steps exist in cloud-init 20.3 and later; Debian 12 ships 22.4.2. Nothing encoded is committed, and `cloud-init.yaml` stays the readable source. Checks: the script decodes its own output and byte-compares it with the render. Preflight prints size and margin on every run, warns below 4,096 bytes of headroom, and still exits 2 over the cap. `--emit-user-data <path>` writes what would be sent. The new unit test `infra/user-data/render.test.ts` runs the real `--dry-run`, decodes the way the datasource does, and requires the decoded document and every `write_files` payload, byte for byte, to match the repo file (`yaml` added as a root devDependency). In a `debian:12` container (cloud-init 22.4.2), the datasource helper plus `UserDataProcessor` produced one `text/cloud-config` part, byte-identical to the render, and `cloud-init schema -c` reported it valid. Per-file `encoding: gz+b64` was measured first and rejected (33,761 bytes, still over). Still unticked: a real Hetzner account/token and the first real VM run to "migrations applied". That run is also the first real boot of the encoded path. Left to the founder: 21 E1/Q1 (decision list above). Size no longer forces it, but whether the large on-box scripts belong in first-boot user_data or in deploy-time delivery is still a §9 ownership choice.*
  *2026-10-30 — founder decision GP-1 (`docs/decisions/founder-2026-10-30/governance-product.md`): the on-box scripts are delivered at deploy time. OPERATIONS §9 already says so (197cd24). The file move is follow-up B9-F1 below.*
- [x] **B9-F1 — Move the on-box scripts from `cloud-init.yaml` to `infra/host/` with a sha256 manifest.** Spec: GP-1, OPERATIONS §9 (deploy-time delivery and drift rule), review 21 E1 option 1. Writes: `infra/cloud-init.yaml`, `infra/host/**`, `infra/user-data/render.test.ts`, the deploy step that copies and verifies the manifest. **Done when:** `cloud-init.yaml` carries only what the first deploy needs; every moved script is in `infra/host/` and listed in the manifest with its sha256; the deploy refuses a host whose installed copies do not match the manifest; the render test still passes and the user_data margin is reported.
  *2026-12-21 — Release images deliver the nine-file host payload. Deploy checks both the incoming SHA-256 manifest and installed baseline before replacement. The dry run used 15,124 of 32,768 bytes (17,644 spare). Verified upgrades, rollback and drift refusal locally, including an isolated Linux simulation with stubbed services. Real VM provisioning remains B9.*

## Track C — WP1 ingestion in shadow mode (Aug–Sep 2026) — THE PRIORITY

- [~] **C1 — FIRMS Area API poller (hard deadline: recording by early Sep).** The first recorded day is DS-2's "first recorded day" in `docs/data/DATASETS.md`.
  Spec: DATA-SOURCES wave 1; ADR-002 D1; A18 pitfall table. Needs: B4, B5.
  Poller with the versioned bbox config, canonical source ids (A10), full
  provenance + reserved footprint fields, `available_at` capture. **Done when:**
  live rows landing continuously; double-poll idempotent (uid no-op).
  *Status: audited against DATA-SOURCES wave 1, ADR-002 D1 and the A18 pitfall
  table, then completed. The live path is in and green — `polling_bbox_v1` (area
  `20,39,31,46`, version and now digest pinned by test), the frozen §1a source
  ids with the retired MODIS never polled live, `day_range=2` on every cycle,
  per-row provenance (`source_registry_version`, `ingest_config_version`,
  `scan_km`/`track_km`, `collection_version`, `confidence_raw`), `available_at`
  stamped by the adapter when the body completes and flagged — never clamped —
  when it precedes `acq_ts`. Double-poll idempotence is now proven twice over: a
  cycle test that runs `runIngestCycle` twice against a uid-keyed store, and an
  integration test that genuinely re-polls the same window against Postgres and
  lands zero rows. Pitfall 10 was the one real gap and is closed —
  `core/ingest/firms-availability.ts` plus an optional `fetchDataAvailability`
  on the FIRMS port compare every poll against the provider's own
  `data_availability` response, so a successful-but-empty poll during an
  upstream outage is reported as `upstream: stale` on the cycle line instead of
  reading as a quiet afternoon; the paging leg stays with C5. Two things are
  deliberately not done here: the per-row provenance* digest *needs a
  `detections.ingest_config_digest` column and migrations are B4's (only the
  version string is stored today), and pitfall 7's "VIIRS `low` never alerts on
  default zones" is D9's decision function, not ingest — `low` is normalized,
  stored and never dropped. Remaining for "live rows landing continuously": the
  FIRMS MAP_KEY and the deployed VM. Nothing in the code.*
  *2026-10-11 — the per-row digest gap is closed. Migration 025 adds
  `detections.ingest_config_digest` as `text` like `clustering_runs.config_digest`,
  plus a format CHECK (`^[0-9a-f]{8}$`, the `configDigest` FNV-1a shape). It is
  nullable on purpose: rows written before 025 have no recorded digest, and
  stamping today's would assert the very thing the column exists to prove. Every
  writer fills it from the same config object whose version it already stores:
  `FirmsPollRun`/`GranuleSlotRun` carry `pollingBboxDigest` beside
  `pollingBboxVersion`, `detectionRecords`/`granuleDetectionRecords` map it, and the
  C7 SP staging path takes it from `BackfillJob.pollingBboxDigest` (the manifest
  format is unchanged). The live insert and the staging insert both send 20 columns.
  The column and CHECK propagate to every month partition, and the
  `LIKE detections INCLUDING ALL` staging table inherits both, so ATTACH still matches.
  The integration swap test now asserts the attached SP partition carries the
  `polling_bbox_v1` digest (`91e946a7`) and the CHECK. A new integration test shows a
  pre-025 row stays NULL and a version string written as a digest is refused. The
  double-poll tests compare whole rows, digest included. Types were regenerated with
  `db:codegen` against a migrated PostGIS 16, and 025 rolls back and re-applies
  cleanly.*
  *2026-10-27 — the append and the `ingest_batches` row are now one transaction
  (`ports/ingest-batch-writer.ts`, `pg-ingest-batch-writer.ts`). Before, a failure
  between them left detections whose `available_at` had no batch row, and the identity
  pipeline, which queues on that table, never clustered them. A failed batch row now
  rolls the rows back, the outcome is `write_failed` and freshness records a failure;
  the next poll re-delivers the rows under its own batch. Quarantine entries stay
  outside the transaction, and a batch row alone (0 inserted) is still written when the
  atomic write fails, so the breaker keeps its history. Unit and PostGIS integration
  tests show a failure in the second write leaves neither write behind. Not ticked.*
- [x] **C2 — CSV validation + quarantine + anomaly breaker leg.** Spec: A23; 01
  §6.1.3. Needs: C1. E1-grade validation (incl. MODIS scan/track NaN guard,
  `available_at < acq_ts` clamp/flag), raw bytes retained on quarantine, batch
  size > N× baseline → quarantine + skip alerting. **Done when:** malformed
  fixture rows quarantine instead of landing.
- [~] **C3 — LSA SAF LSA-502 adapter + sandboxed netCDF worker.** Spec:
  DATA-SOURCES wave 1; A23. Needs: C1 pattern. SEVIRI FRP + CLM cloud mask;
  netCDF parsing in a sandboxed worker (E3). **Done when:** recording; a poisoned
  netCDF cannot crash the ingest process.
  *Second leg met: the sandbox boundary, the slot planner, the untrusted-payload
  reader and the GEO poll cycle are in and covered — a decoder that segfaults,
  hangs, ignores SIGTERM or floods its pipe is recorded as an outcome and the
  cycle survives. Two blockers remain for "recording": EUMETSAT/LSA SAF
  credentials for the fetch adapter (EXTERNAL-ACCOUNTS), and C3a below — nothing
  yet turns HDF5 bytes into the payload the reader expects.*
  *2026-09-25 — the decoder for the second blocker exists (C3a, `createH5wasmDecoder`) but is not wired into the worker; it waits on a real granule to confirm the layout, and on bzip2 unpacking.*
- [~] **C3a — Spike: granule decode implementation.** Spec: 02 R-9; 05 §5.6.2 E3.
  Needs: C3 boundary (landed). h5wasm in-process vs a Python sidecar behind the
  existing `GranuleDecoder` port: LSA-502 HDF5 and LSA-509 netCDF-4, decode time
  per slot, image size, and what each does to the E3 containment argument.
  **Done when:** written outcome doc in `docs/spikes/`, and one real LSA-502
  granule decodes to a `fire-watch.granule.v1` payload.
  *2026-09-25 — outcome doc `docs/spikes/c3a-granule-decode.md`: h5wasm 0.10.3 (pinned; NIST + HDF5 BSD licence) inside the existing child-process wall under the Node permission model (fs-read allowlist, no writes/child processes/eval, 512 MiB wasm + 256 MiB heap caps); Python sidecar is Plan B behind the same port. `createH5wasmDecoder` (`server/src/adapters/sandbox/`) reads the LSA-502 list product into `fire-watch.granule.v1`; 35 tests on synthetic granules (payload passes `parseGranulePayload`; ~0.2 s per slot end to end; a 3712² full-disk gzip grid reads in 0.3–0.5 s under the caps; sandbox escapes refused). Done-when NOT met: no real LSA-502 granule decoded (no LSA SAF credentials); dataset names/scaling/time attribute unverified and fail as refusals. Open: bzip2 unpacking, per-pixel time (slot time used), provisional 0.8/0.5 confidence thresholds, libhdf5 2.0.0 advisories, HDF5-DIAG stderr can truncate the child's reason, image size, network denial must be in the container, no software-licence register.*
  *2026-09-25 (wave C) — bzip2 and stderr open points closed (code only; done-when still NOT met, no real granule). `.bz2` is unpacked inside the sandboxed child before h5wasm by an in-repo bounded bunzip2 (`server/src/adapters/sandbox/bunzip2.ts`, no new dependency; seek-bzip accepts a stream missing its end-of-stream marker, bz2 cannot stop a bomb part-way, compressjs is GPL, @foxglove/wasm-bz2 needs its output size up front). Caps: `FW_DECODE_MAX_UNPACKED_BYTES` 128 MiB absolute, `FW_DECODE_MAX_UNPACK_RATIO` 1000x above a 32 MiB floor; a bomb exits 65 with the cap as the reason. Block and stream CRCs checked, every truncation refused, multistream decodes like `bzip2 -d` against one cap, trailing garbage refused; round-trip tested against system bzip2 1.0.8. The child reports its reason as a `fw-decoder-reason:` stderr line that the wall puts ahead of HDF5-DIAG noise (tested with a real DIAG stack). Remaining: real-granule layout, acquisition time, confidence thresholds, libhdf5 2.0 advisories, image pruning, network, licence register.*
- [~] **C4 — EFFIS + weather adapters.** Spec: DATA-SOURCES; ADR-001 A1.2; A19.
  Needs: C1 pattern. FWI + BA perimeters via our proxy (serve-stale + content
  sanity); weather per the A19 source-of-record decision. **Done when:**
  recording with freshness tracked.
  *Status: the full recording code path is in and green — versioned configs
  `effis_layers_v1` (FWI WMS + BA-7-days WFS) and `weather_context_v1` (ECMWF
  Open Data per A19; Open-Meteo nowhere, per the §D3 licence fence), the A2.2
  content-sanity gate, serve-stale as a store-layout property (only sanity-good
  bodies atomically replace `overlays/effis/<id>/current.<ext>`; poison kept as
  dated evidence — proven by 200+ServiceException / blank-image fixtures),
  ECMWF `.index` byte-range fetch with GRIB2 sanity and idempotent re-runs,
  fs-backed feed-status store merged into the health endpoint, worker cycles
  (EFFIS 6 h, weather 1 h) inside C5 budgets. Remaining for done-when: deployed
  VM with `FIRE_WATCH_STATE_DIR` + live endpoints, the G4 serving route +
  edge-cache TTL, and the healthchecks.io `effis-refresh` slug.*
- [~] **C5 — Freshness budgets + health endpoint + meta-alerting.** Spec: A22.
  Needs: C1. Per-source budget table live, canonical freshness endpoint,
  three-leg meta-alerting (healthchecks.io heartbeat), 500-on-stale. **Done
  when:** killing a poller pages within budget.
  *Code legs met: the budget table (`core/config/freshness-budgets.ts`, version
  `freshness_budgets_v1`), the evaluator, `GET /api/health/freshness` on
  `dist/app/api.js` — 500-on-critical, `no-store` + CDN bypass, rate-limited,
  unauthenticated, `/api/v1/meta/freshness` deliberately 404 — plus the
  healthchecks.io heartbeat pinged from the worker after any non-failed cycle
  (failed = zero sources ran, the status write failed, or nothing was stored;
  one source of three failing still pings, deliberately — per-source failures
  are the freshness budgets' job, not the heartbeat's).
  Remaining for "pages within budget": the deployed VM and FIRMS credentials
  (C1), the healthchecks.io check and UptimeRobot monitor themselves
  (EXTERNAL-ACCOUNTS), and the Grafana Cloud leg.*
  *2026-09-25 — Grafana leg built, unticked: pure exposition core (`core/observability/prometheus-text.ts`, `metric-catalog.ts`), registry in `adapters/metrics/`, `/metrics` on a separate internal Fastify listener (`adapters/http/metrics-server.ts`) — off unless `FIRE_WATCH_METRICS_PORT` is set, loopback by default, bearer token file required on any other bind; a test proves the public server 404s it, and `/api/health/meta` stays unregistered. Exported: API freshness verdict (same inputs as `/api/health/freshness`); worker heartbeats, loop run/finish/duration, ingest per-source counters, meta-alert readings (L-8 queue age, approval pending); backup CLI node-exporter textfile. `infra/metrics/` holds the Alloy config (secrets by file/env) and Mimir rules mirroring the OPERATIONS paging table; `metrics-rules.test.ts` pins every rule metric to the catalogue and every threshold to its code constant. Blocked on: host, Grafana Cloud stack/token, compose wiring, rule loading. Not exported yet: degradation tier, SSE rejects, event-loop lag, WAL lag, alert deferral/drop counters, dispatch/R2-mirror loop metrics (heartbeats are).*
  *2026-09-25 (wave C) — remaining exports done: API `fw_degradation_tier` (0 SSE / 1 poll; T2 is unobservable server-side), `fw_sse_connections`, `fw_sse_rejected_total{reason=not_offered|not_ready|capacity|client_cap}` via a stream-route `onRefused` hook; both processes `fw_event_loop_lag_p99_seconds` (own sampler on the metrics listener, separate from demotion's); worker loops `dispatch`, `r2_mirror_push`, `r2_mirror_age` emit `fw_loop_*`; `fw_alert_sends_dropped_total{reason="ttl_expired"}` produced from gateway `closed` events. Mimir rule `AlertSendsDropped` (`increase(...[15m]) > 0`, pages) in `queue.yaml`, pinned to `alertDeferralPages`. Still open: `fw_alert_sends_deferred_total` (no producer — B unarmed, manual broadcast unwired), `dropped{reason="expired_unapproved"}` (no deadline sweeper), WAL archive lag (no WAL archiving), no rules for tier/SSE/lag (no thresholds; the §3 `tier == 2` page cannot fire from the server). OPERATIONS U-2 now names `fw_event_loop_lag_p99_seconds`.*
  *2026-09-26 (wave E) — `fw_alert_sends_deferred_total{reason=over_budget_b|manual_approval}` produced: every outbox write goes through `core/alerts/outbox-enqueue.ts`, which enqueues `awaiting_approval` drafts in one call per reason and counts only newly inserted rows (A1.12 "rows entering"; an A1.11 redelivery is not counted; a decision-log `defer` writes no outbox row and is not a deferral). The evaluation cycle reports `deferred`; the worker wires the loop through `observeAlertEvaluation` (series at zero from the first cycle), guarded by a source test in `metrics-wiring.test.ts`. It reads 0 until D5's budget B or the manual broadcast is armed (founder decisions, unchanged). No Mimir rule — A1.12 pages on the deadline and on drops, not on a deferral. Still open: `dropped{reason="expired_unapproved"}` — needs the deadline sweeper (UPDATE past `queueExpirySeconds` in `adapters/db`; the predicate exists in `dispatch-decision.ts`), listed as a founder decision; WAL archive lag — needs WAL archiving itself (wal-g → R2, OPERATIONS §5 / U-8), a `pg_stat_archiver` read in `adapters/db` feeding the existing `wal-archive` freshness row (15 / 60 min) or a gauge, and a founder call on paging.*
  *2026-10-30 — WAL lag 15/60 min and the `expired_unapproved` sweeper rule decided (thresholds-ops C5-a..c); both unbuilt (no archiver, sweeper not written).*
  *2026-12-21 — C5-b implemented in the opt-in dispatch loop. Each cycle expires up to 100 approvals at the six-hour deadline, skipping locked rows. The drop counter and dispatch page flag cover both expiry reasons. Local PostGIS verified the runtime role and lock handling. Dispatch remains off by default. Hosted monitoring and WAL lag remain open.*
- [~] **C6 — Backups + paging (shadow season protection, B2 blocker).** Spec: A22;
  13 B2. Needs: B9. Nightly encrypted pg_dump to R2, restore script tested once,
  uptime paging. **Done when:** a restore onto a scratch VM succeeds; the season
  archive is no longer single-copy.
  *2026-09-24 — built, uncommitted, not ticked (no host). Core `server/src/core/backup/`:
  dated keys (`fw-main/{daily,weekly}/…`, `fw-personal/daily/…`), retention (main 14 daily +
  56 days weekly, personal 28 daily), checked fail-closed against `ERASURE_HORIZON`; a two-set
  dump plan from one exported snapshot; `backup-run`/`restore-run` (a personal artifact at or
  past retention is refused; a main-only restore leaves personal tables empty). Adapters
  `adapters/backup/` (process runner defaulting to `docker compose exec -T postgres`,
  pg_dump/psql/age, SigV4 R2 store with a write-only token, local-fs store, healthchecks
  pinger); `app/backup-cli.ts`, `app/restore-cli.ts` (exit 0/1/2, secret-free
  `backup_summary`/`restore_summary`), restore reads with a separate
  `FIRE_WATCH_RESTORE_R2_*` credential; `server` scripts `backup`/`restore`;
  `infra/backup/` service + timer (02:20 UTC ±15 min, `OnFailure=` pages). Runbook 02 now
  describes the real restore. 123 unit tests; the Docker integration test skips. Done-when
  needs: a restore onto a scratch VM, cloud-init switched from the rclone job (the file is at
  its size cap), `age` on the host, the VM dist location, the restore credential,
  `schema_migrations` in `table_backup_class` (migration 013), per-table gauges at dump time,
  and a second copy of the season archive. Open: monthly tier, credential/age-identity
  holder, bucket/EU, backup hour, R2 versioning, the `alert_outbox` projection, ledger
  backup class, sign-off on the manual promotion rename.*
  *2026-09-25 — remainder built, still unticked (no host): migration **013** classifies `schema_migrations` as `main` in `table_backup_class`. The nightly backup counts exact rows + `pg_total_relation_size` per table inside the dump snapshot, emits `fw_backup_table_rows`/`fw_backup_table_bytes` (`relation`, `set`) as a `table_gauges` line and a `table_shrinkage` line against the last good night (ledger `<staging>/table-gauges.json`); gauge/ledger failures never fail the backup. Integration assertions written, unrun (no Docker). Open: gauges as an R2 sidecar per artifact, classification read inside the snapshot, shrinkage paging thresholds, partition churn as `vanished`, no exporter yet.*
- [~] **C7 — NRT→SP partition-swap machinery (stub).** Every run, swap or dry-run, is a dated history line under DS-1 and DS-2 in `docs/data/DATASETS.md`. Spec: ADR-002 D7 as amended
  by A13. Needs: B4. Staging load + sanity counts + swap + month-scoped
  re-cluster hook (no-op until D-track exists). **Done when:** dry-run on a
  backfill month passes sanity checks.
  *Status: machinery is in and green — `core/promotion/**` (month windows,
  fail-closed sanity gate `sp_swap_sanity_v1`, staging load via the real CSV
  parser, orchestrator with dry-run driving the identical path minus the swap),
  ports for archive reader / staging store / re-cluster hook (no-op until
  D-track), pg adapter doing DETACH → rename → rename → ATTACH in one
  transaction with the retired NRT partition kept, and a
  `sp-promotion-cli.ts` (`--month=YYYY-MM [--dry-run] [--confirm]`). 84 unit
  tests + a synthetic-month testcontainers integration test exercise the full
  path incl. dry-run sanity checks (CI-only). Remaining for done-when: a
  dry-run on a REAL backfill month — blocked until the B8 download runs (FIRMS
  key + host). Numeric sanity bands are deliberately unfitted (band=null →
  `--confirm` required) until the first two real swaps; re-cluster steps 4–6 of
  D7 are D-track by design. 2026-08-31: the follow-up is closed —
  `server/package.json` now carries `promote` (`dist/app/sp-promotion-cli.js`)
  and `replay` (`dist/adapters/fixtures/replay-cli.js`), so neither CLI is
  reachable only by typing a `dist/` path from memory.*
- [~] **C8 — Licence pinning + log redaction.** Spec: A23. Needs: C1–C4.
  `docs/licenses/` per adapter with text + date; pino redact covering MAP_KEY as
  URL path segment. **Done when:** grep for the key in logs finds nothing.
  *Status: the redaction leg is done and executably proven; the licence leg has
  one source whose terms could not be established from repo documents, so the
  task stays open. Redaction lives at `core/observability/redact.ts`
  (dependency-free) behind a single process sink, `app/logging.ts` — every
  entrypoint (`worker`, `api`, `ingest-cli`, `backfill-cli`,
  `sp-promotion-cli`) now writes through it and no longer touches
  `process.std*.write`, so the reporters are covered without being edited and a
  new call site cannot forget. Two legs: exact values read from the environment
  (longest first, so a DSN does not survive as a shell), and credential-shaped
  path segments inside URL-like substrings — which is what catches the MAP_KEY
  in `…/api/area/csv/<key>/VIIRS_SNPP_NRT/…`, including a key this process
  never held. Replacement is always the full `<32 characters>`, never a prefix.
  The done-when is a test, not a claim: it assembles a log from seven realistic
  failure paths (config dump, a `ConfigError` quoting the bad value, `fetch
  failed` with the URL in `cause`, a stack, a cycle report, a heartbeat error,
  a DSN inside a driver error) and greps — no key, no password, not even their
  first eight characters. pino was evaluated and declined for now: its `redact`
  works on field paths and cannot express "credential-shaped segment inside an
  arbitrary string", so this module would still be needed as its censor.
  Leaks found in files outside this task's edit scope, all currently non-live
  but each one step from live: `core/ingest/firms-poller.ts:138,153` and
  `core/backfill/backfill-run.ts:216` log `error.message` verbatim and are safe
  only because `firms-http-client.ts:75` redacts what it throws — anything
  thrown outside that adapter (an injected client, a retry wrapper, an
  `AbortError` from a supplied `fetch`) arrives raw, and the sink is now the
  second line of defence. That same redaction at `:75` is substring-exact and
  would miss a percent-encoded key — correct today only because `assertMapKey`
  restricts the charset. 2026-08-31: the last hole is closed —
  `adapters/fixtures/replay-cli.ts` now goes through `processLog()`. Its stderr
  diagnostics (fixture failures, gate problems, blocked-scenario notes) became
  canonical-JSON records, greppable by field instead of by prose; its stdout
  report keeps its exact bytes and only passes `log.line`'s redactor, which
  cannot disturb it because the shape leg looks only inside URL-like substrings
  — the property that keeps it from eating `detection_uid`s. A bad `--gate=`
  value or an unreadable fixture used to escape as an uncaught throw, printing a
  stack straight to stderr: the one write the sink could not redact. It is now
  `log.fatal` with exit 1. Re-verified after the change: the CI-2 double run
  under `TZ=UTC/LC_ALL=C` and `TZ=Pacific/Kiritimati/LC_ALL=tr_TR.UTF-8` is
  still byte-identical. Licences: seven sources pinned,
  each with verbatim terms and a retrieval date, and `docs/licenses/README.md`
  carries the rule that no new adapter lands without a file there. ECMWF Open
  Data was initially recorded as unestablished, then verified upstream on
  2026-08-15 against the dataset page and the ECMWF Terms of Use — CC BY 4.0
  **plus** the Terms, which apply in addition, and our case is the *service*
  form: five components that travel together (`This service is based on data and
  products of the European Centre for Medium-Range Weather Forecasts (ECMWF)`,
  `Source www.ecmwf.int`, the CC BY 4.0 statement, ECMWF's liability
  disclaimer, and a modification indication that is **mandatory for us** since
  everything we publish from that feed is resampled or derived). The obligation
  is prominent (not behind a collapsed expander), complete, and revocable —
  "Users must remove attribution if requested by ECMWF". Recorded as row 22 of
  the verbatim attribution table in DATA-SOURCES. 2026-09-03: the
  `packages/contracts/src/credits.ts` half landed — the five components are five entries
  (`ecmwf-service`, `ecmwf-source`, `ecmwf-licence`, `ecmwf-liability`,
  `ecmwf-modified`) sharing a new `derived:ecmwf` condition and the
  `credits-page` surface, plus `ecmwfComponents()`, which returns them as one
  unit in Terms order and **throws** if any is missing, because a partial ECMWF
  attribution is a licence breach rather than a rendering degradation. The split
  into five rows is a registry constraint, not a licence one — the registry
  holds one string per entry and the obligation is five strings that travel
  together, so the unit lives in the function. Only the first four are ECMWF's
  wording; `ecmwf-modified` is ours and is the one line a reviewer may re-word.
  The tests assert those four verbatim, that all five are owed together or not
  at all, their order, and that they are owed on the credits page only — the map
  corner cannot carry a four-sentence disclaimer, and the Terms' "prominently"
  is not satisfied by shrinking the wording to fit one. What code still cannot
  enforce, now written down as a review obligation in
  `docs/licenses/ecmwf-open-data.md`: *prominent* display — the registry can
  name the surface, not vouch that the surface renders it above the fold. Still
  open, and correctly so: **EFFIS**
  publishes no mandatory string, so ours is a construction, and redistributing
  the raw danger raster is not cleared (ECMWF/Météo-France inputs, GATE-v2);
  the **EUMETSAT** per-product text needs a Data Store registration to
  transcribe; and three ECMWF readings are ours rather than the provider's (the
  service-agreement clause's scope, the wording of the modification indication,
  and the absence of an ECMWF section in review 09). Nothing was invented —
  every unestablished term is an Open item rather than a guess.*
  *2026-09-26 (wave D) — redaction leg extended to personal data (gap found 2026-09-25: an arbitrary error string such as a pg `Key (email)=(…)` echo reached the log verbatim). New `core/observability/free-text.ts`, run by `redact.ts` `text()` after the secret and URL legs, so it covers messages, cause chains, stacks, nested values and `log.line`: e-mail addresses (incl. `%40`) → `<email address>`; Telegram chat ids only behind a `chat_id` label, plus a `*chat_id` field-name leg in `value()` → `<chat id>`; `Bearer`/`Basic` credentials, JWTs and Telegram bot tokens → `<N characters>`. Rejected with reasons in the module: bare integers, lat/lon pairs (public detections share the shape; 05 §5.3.2 is enforced at source by logging zone ids), IPs (LIA-1), phone/name/address. Negatives pinned: ISO timestamps, UUIDs, metric names, SQL states, paths, digests, detection coordinates, pnpm `pkg@x.y.z`. Fixed a pre-existing quadratic rescan in `URL_LIKE` (200 000 letters ≈ 1 min → ms); 13 adversarial 200 kB inputs are time-bounded in tests. `SECRET_ENV_VARS` gained the Telegram bot token, VAPID private key, ArcGIS key, R2 mirror pair and metrics token file path. End-to-end test through a real `createProcessLog` sink. `telegram-channel.ts` no longer prints the migrated chat id (the error says "migrated to a supergroup").*
- [~] **C9 — Ingestion-parity + lag monitors.** Spec: A23. Needs: C1.
  Week-one parity check vs the FIRMS map; NRT-lag histograms feeding
  `availability.json` (D-track fixture input). **Done when:** parity report
  produced; histograms persisted.
  *2026-09-23 — code done, uncommitted, not ticked. Pure NRT-lag histogram
  (`core/ingest/lag-histogram.ts`, edges `nrt_lag_histogram_v0`, per UTC day of
  arrival) + recorder, persisted by migration **008** `nrt_lag_histograms` (a changed
  digest under the same version is refused, not overwritten); hourly worker loop
  `lag_histograms`; `lag-histogram-cli export` writes `availability-profile@0`. Parity
  comparator + read-only `parity-cli` (exit 0 parity / 1 deficit / 2 misconfigured).
  101 unit tests; 16 integration tests skip without Docker. Blocked on host + FIRMS
  key for the week-one parity run and real histograms. Founder decisions: edges v0,
  near-match tolerances (null = off), and what `availability.json` means — 06-qa
  §5.2.2 vs DS-2/review 23 E5 disagree; profile@0 is the lag distribution only.*
  *2026-10-30 — parity tolerances stay `null` until week-one data (thresholds-ops C9).*

## Track D — WP2 clustering & identity engine (Sep–Oct 2026, critical path)

> **Paused 2026-10-30** (GP-6): no new D item is dispatched until a provisioned host records
> live detections. An item already in flight may finish.

- [~] **D1 — Incremental clustering core.** Spec: ADR-002 D2/D3 + A14 tie-break
  appendix. Needs: B5, C1. Per-batch algorithm, eps per source, T_LINK, GEO
  attach-only with pinned tie-break. **Done when:** S1/S4/S5 fixtures pass;
  double-run byte-identical (CI-2).
  *Status: the engine is in and green — `core/clustering/**`, 10 pure modules
  plus a `ClusteringStore` port, 9 test files / 123 tests, no SQL and no clock
  in core. `clusterBatch` builds the assigned-uid index **before** eviction (so
  an overlapping poll cannot re-mint an event for a row whose cluster just aged
  out), orders the batch by `(available_at, source, lat, lon)` and asserts that
  order is total rather than assuming it, then per row resolves ε from source
  and footprint and links single-link — any member within ε, not the centroid.
  Coarse sources attach only and never merge; fine sources merge with the D3
  survivor rule, and assignments already emitted earlier in the same batch are
  rewritten onto the survivor so the rest of the batch sees one consistent
  working set. Every A14 Appendix-A rule has a test that fails if the rule is
  weakened: rule 1's equidistant-GEO tie is run twice with creation order
  inverted and asserted to be a genuine tie, so "lowest public id",
  "northernmost" and "geography" each fail one orientation; rule 2's tie pair
  was found by search because symmetric 5-dp offsets come out bit-identical and
  would not have proved the 1 mm quantisation is load-bearing — the chosen pair
  differs by 0.19 mm raw, ties quantised, and the raw-nearer one is the wrong
  answer, so removing the quantisation flips two tests. Byte-identity (CI-2) is
  **done** and reuses `core/replay/double-run.ts` rather than adding a second
  harness: repeat-from-scratch, 16 seeded permutations of an 8-row batch that
  reaches every branch, one-batch-vs-two equality, fixed-point replay, and a
  guard that no float escapes into the artifact. What keeps this unticked is
  the fixture half of the done-when, which is D5's: there is no fixture
  directory, no loader wiring and no `expected.json` yet. The clustering-side
  behaviour of all three scenarios is covered in `scenarios.test.ts` with the
  boundary stated in its header — S1 is fully D1's and passes (one
  cross-border fire, two country-scoped downloads, one event with a stable id
  in either polling order, with a transient in-batch split repaired by the
  merge before it escapes); S4's hard override is D6's scoring and S5's status
  and alerting are D4/ADR-004, so those `expected.json` files cannot assert
  what GATES §1.1 says they assert until those tracks land. One deliberate
  deviation to review: `temporalGapMs` returns 0 when an acquisition falls
  inside a cluster's existing `[started_at, last_detection_at]` span, which is
  more permissive than a literal reading of "`last_detection_at` within
  T_LINK". It only admits rows the strict reading would reject as too old while
  the cluster demonstrably already covers that instant; the case is tested.*
  *2026-09-23 — live identity pipeline implemented and wired into the worker
  (`app/identity-wiring.ts`, 60 s, ≤24 batches/cycle, own pool of 2): clusters newly
  ingested batches into registry events, applies merges/tombstones/reignition links
  and aggregates in one transaction per batch, one `clustering_batches` ledger row per
  batch (migration **005**), then a lifecycle tick. The live cycle reproduces the
  replay registry through a fake store; replay stays byte-identical. Not ticked: the
  Postgres integration tests (005 + `pg-clustering-store`) have never run — they need
  CI with `FIRE_WATCH_REQUIRE_DOCKER=1`. 19 open decisions shipped unarmed/null are
  listed in WORKLOG 2026-09-23 (cadence, late batches below the cursor, quarantined
  rows never clustered, D7 promotion on config change, …).*
  *2026-10-27 — late batches below the cursor are no longer skipped. A second ingest
  writer (the CLI beside the worker, an overlapping deploy) could commit a batch behind
  the newest ledger entry, and the forward-only cursor never offered it, so its rows
  were never clustered. `pendingBatches` and the J1 identity-lag read now ask the ledger
  (an anti-join on `clustering_batches`), bounded to one active window back or at or
  after the newest entry; the `withBatch` ledger re-check keeps it idempotent. A late
  batch is applied after newer ones, so the live registry can differ from a replay in
  `(available_at, source)` order; one older than both bounds is still not clustered. No
  migration. Not ticked.*
  *2026-10-30 — the 19 open decisions are ruled (data-policy D1-a..h). Left: the fixture half (D5). Cluster retention is FD-4.*
- [x] **D2 — Merge semantics + `migrateAlertState`.** Spec: ADR-002 D4, I2/I3.
  Needs: D1, B4 (alert-state tables exist). Survivor rule, tombstones + path
  compression, same-transaction alert-state migration, 20 km hull →
  `needs_review`. **Done when:** S2 passes; I2/I3 property tests green.
  *2026-08-26: the core landed — `clustering/hull.ts`, `registry/alias-registry.ts`
  (I2, with a fast-check model against naive union-find), `registry/alert-state.ts`
  (`foldAlertStates`, I3 / CI-5) and `registry/merge-plan.ts` (`buildMergePlan`, one
  value an adapter cannot half-apply). Left unticked only because S2 had no harness.*
  *2026-09-18: ticked. Both halves of the done-when have been true since 2026-08-30
  and nobody closed the loop: `server/fixtures/S2/` is green under
  `--gate=pre-merge` (survivor minted from the older cluster's seed, the absorbed id
  a tombstone resolving to it), and the I2/I3 property suites are in the unit run
  (`registry/`: 7 files, 116 tests). The one line of GATES S2 this does **not**
  cover is the HTTP half — "permalink resolves 200 + `mergedInto`" — which the
  fixture's own `asserts` hands to the WP3 read path (E-track) and which is ADR-002
  D3 item 5, not D2's scope. The reignition leg of `migrateAlertState` is D3's and
  closed with it.*
- [x] **D3 — Reignition linking.** Spec: ADR-002 D5 + A14 defaults. Needs: D1.
  Within/past-T_LINK paths, fuel windows incl. unclassified default, parent
  tie-break, `possible_reignition` + `related_event_id`. **Done when:** S6
  passes.
  *2026-08-27: the rule is implemented and tested — `ports/reignition-reader.ts`
  (the candidate read) and `registry/reignition-plan.ts` (`buildReignitionPlan`:
  eligibility, parent tie-break, one `related_event_id` per event, and the
  ADR-004 A1.6 alert inheritance). Unticked because the S6 half needs D5's
  fixture harness, which does not exist; the S6 stand-in in
  `reignition-plan.test.ts` drives the engine over a cooled megafire instead.
  Two notes for review: the fuel band is `null` for every event today —
  `fire_events` has no land-cover column and the classifier is unbuilt, so
  Appendix A rule 5's 14 d middle band applies everywhere, which is the rule's
  own answer rather than a stub; and a batch that both merges and reignites the
  same pair writes no relation, because the merge is stronger evidence.*
  *2026-09-02: ticked. `server/fixtures/S6/` now exists and is green under
  `--gate=pre-merge`: a 180 MW fire cools for 60 h and the detection that
  returns is past `T_LINK`, so it seeds a second event carrying
  `possible_reignition` back to the first — the fuel-window path driven over a
  fixture's clock rather than through a unit-test stand-in. The parent is still
  `signal_weakening` at the end, which is the "no false `no_longer_detected`"
  half of the scenario: E reaches 3.5, past the ordinary 3.0 bar and short of
  the large-event 5.0 one. Verified by counterfactual — the same fixture with
  the seed detection at 50 MW instead of 180 MW closes the parent, so the
  large-event threshold is what holds it open rather than the arithmetic
  happening to land low. FER is not asserted: nothing in the replay report
  carries it, and inventing the field would be the plausible-constant mistake
  the register exists to prevent.*
- [~] **D4 — Lifecycle E-accumulator + PassPredictor.** Spec: ADR-002 D6 as
  amended by A14; A6. Needs: D1, C3 (cloud mask), C9 (lag data).
  PassPredictor port + static pass-time table v0 validated against WP1 data;
  per-source weights, cloud gating, per-source freeze, retired-source exclusion,
  14-day fallback, officially_* re-detection transition. **Done when:** S7, S8,
  S11, S12 pass.
  *2026-09-01: every rule in the line above is implemented and tested —
  `ports/pass-predictor.ts` (the port), `lifecycle/static-pass-predictor.ts`
  (`pass_table_v0`), `config/lifecycle-params.ts` (`lifecycle_params_v1`),
  `lifecycle/e-accumulator.ts` (per-source weights, cloud bands, GEO slot rule,
  per-source freeze) and `lifecycle/lifecycle-state.ts` (the three non-tradeable
  transition conditions, large-event thresholds, A2.3(3)'s 14-day fallback,
  A2.2's re-detection, A1.3's display window). 181 tests.*

  *2026-09-02: the done-when is met — S7, S8, S11 and S12 are authored and green
  under `--gate=pre-season`, each built so its claim is visible in the final
  report rather than in an intermediate tick nothing asserts. S7 (cloudy gap):
  two days of 90 % cloud accrue nothing and a third at 60 % accrues half weight,
  E = 2.25, weakened and never closed. S8 (transient outage): the three VIIRS
  feeds are out for 44 h, SLSTR alone only weakens the event, the first poll
  after recovery closes it, and the fixture ends 44 h past that close so the
  tier is still `map` — a broken freeze would close a day earlier and leave it
  at `feed`. S11 (retired source): the only feed that ever saw the fire is
  MODIS, retired the next morning; the surviving VIIRS and SLSTR overpasses
  still weigh misses, so it closes on schedule and ages to `feed`. S12
  (re-detection after `officially_extinguished`): a declaration at 18:00 stands
  at the next poll, and the detection 35 h later returns the *same* event to
  `active` with both uids, rather than minting a new fire.*

  *Still unticked for the one reason outside the rules: the "validated against
  WP1 data" half cannot be done. WP1 has produced no measured arrival times, so
  the table's local solar hours and delivery lags are a stated fit to be
  refitted, flagged as such in the file.*

  *Three notes for review. (1) `expectedOverpassSources()` in contracts takes no
  instant and therefore cannot express A2.3(2) at all; the predictor derives
  retirement-as-of-an-instant from `SOURCE_REGISTRY` + `statusEffectiveFrom`
  itself rather than change frozen contracts, so the same answer now exists in
  two places if another caller ever needs it. (2) `EventObservationSnapshot`
  gained `inactiveSinceMs` and `geoWeightSpent`: A1.3 measures the display window
  from the transition, not from the last detection, and the GEO daily cap is a
  ceiling on a UTC day rather than on a tick — without the carried balance a job
  running four times a day lets a stationary sensor contribute four times what
  the parameter allows. Both are state D6's tick job must persist alongside
  `accumulatedE`. (3) Fade-and-persist is implemented only as far as D6 states it
  — large events leave the map at 48 h like everything else and stay listed. The
  stronger reading on the table (keep the burnt perimeter for the season) is
  still an unresolved product decision in 00-summary's open questions, and the
  state machine deliberately does not pre-empt it.*
  *2026-09-23 — the lifecycle tick now runs live after every identity cycle (see
  D1). With cloud evidence empty and outages unarmed, live transitions do not fire
  yet: the tick advances its watermark and emits nothing. `fuelBand` null, `score` 0.*
  *2026-09-26 (wave F) — correction: the live tick could never fire the 14-day fallback
  either. `trailingUnobservableDays` counted whole UTC days inside one tick window, and a
  per-poll window holds none, so the count was always 0 and a silent event stayed
  `active` on the map forever. Fixed by carrying the start of the blind run between
  ticks (`blindSinceMs` in `EventObservationSnapshot`/`MissEvidence`, split-invariant by
  construction) and persisting it in migration 016 (`fire_events.lifecycle_blind_since`).
  With no cloud feed every pass is still `cloud_blocked`, so the fallback is now the one
  live closure: `server/src/app/pipeline.integration.test.ts` drives 30 days of hourly
  ticks and every event closes `no_longer_detected/unobservable` 14–16 days after its
  last acquisition, leaves the map 48 h later and archives at 7 days. Goldens unchanged.
  Still unticked for the WP1 validation reason above.*
- [~] **D5 — Golden fixture suite S1–S6.** Spec: GATES CI-1 (as re-scoped by A1);
  A6 fixture-sourcing. Needs: B5. Pin fire dates from EFFIS BA archive, build
  `availability.json`, author manifests + expected outputs. **Done when:** CI-1
  wired: clustering merges blocked unless S1–S6 green.
  *2026-08-30: the gate is wired and three fixtures are green, but the done-when
  says S1–S6 and only S1, S2 and half of S5 are authorable today — read this
  entry as "the machinery is finished, the corpus is not". What landed:
  `core/replay/identity-engine.ts` replays a fixture through the real path
  (`clusterBatch` → `buildMergePlan` → `buildReignitionPlan`) instead of the
  placeholder, keeping evicted clusters in an `archived` map because eviction is
  not deletion, and emitting a tombstone per alias with `mergedInto` resolved
  through the alias chain (I1, I2, I3). Manifests now declare `engine`
  (`identity` | `smoke`) rather than the runner inferring it, so `harness-smoke`
  keeps failing when the *harness* breaks. `core/replay/register.ts` is GATES
  §1.1 as data — all sixteen rows, cumulative stages, and a `blockedBy` string
  per row naming the task that owes the fixture; `registerProblems` fails a
  demanded-but-absent scenario and an `S<n>` directory the register does not
  define, while leaving non-`S` names alone. `replay-cli.js --gate=pre-merge` is
  now what CI runs (`.github/workflows/ci.yml`), and its output goes to stderr so
  the CI-2 byte diff is untouched; verified locally, both runs exit 0 and the two
  reports are byte-identical under `TZ=UTC/LC_ALL=C` and
  `TZ=Pacific/Kiritimati/LC_ALL=tr_TR.UTF-8`.
  The three fixtures assert things that are true today and were checked by hand
  rather than accepted from the engine: S1's four pixels are 1.139 km apart
  adjacent and 3.342 km end to end, so the single event exists only because of
  single-link chaining, and the border row re-delivered by the second
  country-scoped poll adds no fifth uid; S2's survivor id was reproduced offline
  through `mintPublicId` to confirm it is minted from the **older** cluster's
  seed, i.e. `compareSurvivor` actually fired rather than the answer happening to
  look right. S5 is deliberately partial and says so in its own `asserts`: the
  "stays Unverified" half needs a score nothing computes.
  What keeps this unticked, beyond the missing scenarios: S3/S4 need D10's masks
  and the ADR-002 D6 score, S6 needs D4's lifecycle, and the A6 half of the task
  — pinning real fire dates from the EFFIS BA archive and building
  `availability.json` — is untouched. The current fixtures are constructed
  geometry with real detection-uid digests, not replayed history, which is enough
  for the invariants and not enough for D7's parameter fit.
  2026-08-31: the engine itself now has a unit suite —
  `core/replay/identity-engine.test.ts`, 13 tests. It exists because the three
  fixtures assert *outcomes* and would still pass if the engine reached them by
  accident; these tests fail if `archived` is dropped, if the reignition
  candidate snapshot moves to after `clusterBatch`, or if the tombstone loop is
  removed. Four properties are pinned by construction, with the geometry worked
  out in the file's own header rather than read off a run: the pinned-version
  guard rejects a missing `clustering_params`, a `_v2` pin and a `sources`
  mismatch, and accepts a fixture pinned to a config actually passed in — proof
  the `config` option is wired rather than hardcoded; eviction is not deletion
  (123 h between polls evicts, and the 120 h-later detection 0.415 km away still
  attaches as `possible_reignition` rather than starting a stranger); a merge
  loser is a tombstone with `detectionUids: []` and **two** events, not three,
  because `clusterBatch` structurally unions the survivor; and no implemented
  decision assigns a `status`, `bucket` or `label`.
  `availability.json` is deliberately still absent rather than stubbed: it models
  per-row NRT lag sampled from a *measured* distribution, its input is C9/WP1
  live data that does not exist, and a nominal profile invented here would land
  as an orphan module asserting a latency nobody measured.
  2026-09-02: S6 is authored and green (see D3), so four of CI-1's six are real
  fixtures. What still keeps this unticked is unchanged: S3/S4 need D10's masks
  and the ADR-002 D6 score, and the A6 half — pinning real fire dates from the
  EFFIS BA archive and building `availability.json` — is untouched.*
  *2026-10-10: the date-pinning half of A6 is done. `availability.json` is not.
  Access to the EFFIS archive is verified: the WFS serves per-year
  `modis.ba.poly.<YEAR>` layers. The 2020–2025 layers were fetched over the polling
  box and hashed. `pnpm run geodata:effis-ba` (`infra/geodata/effis-ba-candidates*.ts`,
  16 unit tests with no network) ranks real perimeters per scenario into
  `server/fixtures/effis-ba-candidates.json`. That file is DS-6, and each fire carries
  its EFFIS id, dates, area, place and source sha256. S1, S2, S3 and S6 each get five
  candidates, e.g.:
  - S1: 239071 Sandanski 2024-08-19, a straddle 2.7 km from Slavyanka.
  - S2: 41712 Elhovo + 41713 Topolovgrad, 2020-08-07..10.
  - S3: 210963 Topolovgrad 2022-09-29, 327 ha, 95 % agricultural.
  - S6: 233724 Svilengrad 2024-07-13..16, 8124 ha.
  S4 and S5 are recorded as `no_fitting_fire`, because a burnt-area archive has no
  record of what did not burn. No S6 candidate has a reignition perimeter
  (≤ 3 km / 14 d), so S6's reignition leg has to come from FIRMS around the chosen
  dates. Still open for the founder: which candidate each scenario uses, and the
  thresholds and anchors (rules `effis_ba_candidates_v1`). The current fixtures are
  not yet recut from these dates. `availability.json` stays out of scope (no measured
  NRT lag), and S3/S4 still wait on D10. Unticked.*
  *2026-10-10 (WorldCover cross-check, from D10) — DS-7 read every 10 m pixel under
  the five S3 perimeters (`server/fixtures/worldcover-landcover.json`,
  `s3_crosscheck`). They are 91–99 % cropland + grassland, but only 11–53 %
  WorldCover cropland (40). Majorities: 210963 Topolovgrad grassland (cropland
  14.5 %), 233933 Karlovo cropland (52.8 %), 44452 Vetrino grassland (14.2 %),
  43276 Cherven Bryag cropland (47.2 %), 275514 Topolovgrad grassland (11.3 %).
  None reaches A6's `likely_agri_burn` threshold of ≥ 70 % WorldCover 40. EFFIS
  AGRIAREAS is CORINE-based and counts pasture and mixed farmland, which WorldCover
  maps as grassland. On these small perimeters (7–24 cells), the 0.005° product moves
  cropland by up to 12 points and crop + grass by up to 16, so per-fire readings use
  full resolution. The selection is unchanged. Still open for the founder: whether S3's
  "agricultural" means WorldCover cropland (then no candidate fits as cut, and the
  selection needs a stricter rule) or cropland + grassland.*
  *2026-10-30 — candidates picked (data-policy D5: S1 239071, S2 41712 + 41713, S6 233724). The recut is FD-2.*
- [~] **D6 — Fixture suite S7–S16.** Spec: A4 register. Needs: D5 harness.
  S7–S10 (per GATES) + S11 (retired source), S12 (officially_* re-detection),
  S16 (bbox-edge fire); S13–S15 stubs handed to their owner tracks. **Done
  when:** all pre-season fixtures green or explicitly stubbed with owner noted.
  *2026-08-31: partially advanced — the two scenarios in this range that are not
  blocked on unwritten code are authored and green. S9 (UTC/DST ingest boundary)
  is a Strandzha fire crossing the 25 October EEST→EET fold: eight pixels over
  three polls, adjacent hops ≤ 0.923 km against ε = 1.25 km and 6.365 km end to
  end, and the two overpasses that read the *same* local wall clock 03:30 are an
  hour apart in UTC and stay in that order; the pixel re-delivered after the fold
  adds no ninth uid. S16 (bbox edge) puts six pixels at 41.90 N stepping east
  across the alertable east edge at 29.8849° E, three on each side, 0.830 km
  apart: one event holding all six, because the polled box reaches ~90 km further
  east than that edge, far more than `MIN_BBOX_BUFFER_KM` = 42 km.
  Both were verified the way the D5 fixtures were — distances computed by hand
  from `clustering_params_v1` before the engine was asked, then the CI-2 double
  run under two zones and locales byte-diffed.
  Two things the authoring turned up and did not paper over. GATES §1.1 S14 said
  "02:30 local" for both 2026-10-25 and 2027-03-28; that is the Central European
  fold, not Bulgaria's. `Europe/Sofia` goes 04:00 EEST → 03:00 EET in October and
  03:00 EET → 04:00 EEST in March, so **03:30** is the reading that happens twice
  and then not at all, while 02:30 is unambiguous on both dates. GATES is
  corrected, with the reasoning kept next to the table so it cannot be
  "simplified" back. And S16's fire is necessarily at sea: the alertable east
  edge is a constant meridian, and at Thracian latitudes it lies in the western
  Black Sea. The scenario is about the geometry of the boundary, not about a
  plausible fire, but a future author wanting terrain has to move to ~45.05 N
  (Danube delta) or ~41.12 N (Şile), not nudge the longitude.
  Note also that two earth models meet in S16 — `polling-bbox.ts` places the edge
  with 111.32 km/°lat and a cosine longitude scale, while `clustering_params_v1`
  measures identity with 111.085 and a linear one. The ~0.2 % disagreement is far
  below both margins here (0.41 km and 2.08 km), but it matters if anyone ever
  tightens the buffer toward `MIN_BBOX_BUFFER_KM`.
  2026-09-02: S7, S8, S11 and S12 are authored and green — the lifecycle
  scenarios in this range, driven over the fixture clock now that
  `identity-engine.ts` ticks D4 once per poll (see D4 for what each asserts and
  the counterfactual that pins it). Their five `blockedBy` flags cleared in
  `core/replay/register.ts` in the same change, because the gate demands the
  directory the moment a flag becomes `null`; the constant that named the
  lifecycle blocker is gone with them.
  One constraint shaped all four and is worth writing down: `expected.json`
  records only the *final* report, so a scenario whose claim is visible only in
  an intermediate poll would stay green through a regression. Each fixture is
  therefore built so the claim lands in the last tick's `status` or
  `displayTier` — S8's is the clearest, where the assertion is carried by `map`
  rather than `feed`.
  What keeps this unticked: S10 needs D10's day-only repeat quarantine rule, and
  S13–S15 are owned by WP6/WP3 and are not stubbed yet. The `--gate=pre-season`
  run exits 0 with those three still carrying a `blockedBy` — that is the
  register doing its job, not the suite being finished.
  2026-09-03: S13 is authored and green against the real `decideAlert` (see D9),
  so of this range only S10, S14 and S15 still carry a `blockedBy`. It is
  `required: 'suite'`, so it is in no set CI-1 demands — though it runs, and is
  diffed, on every replay invocation — and this done-when is unmoved.
  2026-09-07: S14's `blockedBy` cleared too — see D9 for `produceDigest` landing
  — so of this range only S10 and S15 still carry one.*
  *2026-09-23 — S15 is proven elsewhere, not by a fixture: `register.ts` gained
  `provenBy` (S15 → `web/src/core/feed/cursor-client.property.test.ts`, plus
  `snapshot-route.s15.property.test.ts` server-side); `replay-cli --gate` fails if that
  file is missing and prints `replay_gate_elsewhere`; `registerProblems` flags a fixture
  that duplicates an elsewhere-proven scenario.*
  *2026-10-10 — S10 audited against F16's `static_source_policy_v2`; the quarantine half
  matches, the "no alert ever" half does not, so S10 is not counted as proven and this
  stays unticked. S10 was authored and its `blockedBy` cleared in the F16 wave
  (2026-10-01), not here. **What matches:** `dayOnlyRepeat` is 11 §6.2 item 2 nearly
  verbatim — ≥ 3 day (`D`) detections, ≥ 2 distinct UTC dates, no `N` member, every
  member within 750 m of every other ("the same ~pixel"). The live worker
  (`app/identity-wiring.ts` → `scoreWithVerdict`) and the replay (`replay/identity-engine.ts`
  `judge`) build the same evaluator from the same module, so nothing needs wiring. One
  reading delta: "zero night detections *ever*" is checked over the event's members, not
  over the site's history, so a night detection in an earlier event at the same pixels
  (one more than T_LINK = 48 h back) does not block the quarantine, and repeats more than
  48 h apart never pool into one event. A farm that glints every sunny day stays one
  event, so this does not bite S10 itself. By hand from `clustering_params_v1` (lon
  scale 81.936 − 1.3146·(φ̄ − 42.7) ≈ 82.330 km/°, lat 111.085 km/°): the three members
  are 79 m (d1–d2), 67 m (d1–d3) and 146 m (d2–d3) apart, which is well inside ε = 1.25 km
  and the 750 m site. The gap between d1 and d2 is 23.7 h, inside T_LINK, so they form
  one event, and the inline mask's only source (27.5° E) is ~170 km away, so the
  §3.6 override plays no part. The engine agrees: one event labelled
  `suspected_static_source`, bucket `likely`. Varying only d3: at lon 25.39200 (745 m from
  d2) it is still quarantined; at 25.39150 (786 m) it is released and a `new_fire` is
  deferred. **What does not match:** GATES S10's "no alert ever" is not a property of the
  rule. The persistence half of the alert gate is `alert_gating_v1.minDetections = 2`,
  while the quarantine needs 3, so an unmapped farm passes the gate on its *second*
  day-only detection, one detection before the quarantine can exist. The checked-in
  fixture is green only because `poll-02` delivers d2 and d3 together, so the gate first
  sees the event already quarantined. In-memory counterfactuals over the real fixture:
  (a) split `poll-02` into d2 at 10:50 and d3 at 12:10, and a `new_fire` is **sent**
  (`first_alert`) at 10:50 with the daily digest, then `suppress invalidated` at 12:10;
  (b) one pixel per day over three days (polls at 08-12, 08-13 and 08-14, 11:30), and a
  `new_fire` is deferred plus a digest is sent on 08-13, before the 08-14 quarantine;
  (c) the policy unpinned, and a `new_fire` is deferred (`stale_trigger`) plus a digest
  is sent at 12:10, which matches the manifest's own counterfactual; (d) d3 set to `N`,
  and the event is released and bucketed `confirmed`. The rule therefore delivers "quarantined after ≥ 3"
  and does not deliver "no alert ever". For a farm the OSM solar layer maps, the §3.6
  override covers it from the first pixel. For an unmapped one, the second-detection alert
  is what the spec's own numbers produce. **Founder decision**, and no code until it is
  made. The options: (1) hold `new_fire` for an event that so far meets the quarantine's
  shape short of the count (day-only, one site, no night). This delays real day-only fires
  by up to a day. (2) Raise the quarantine to fire at 2 (§6.2 says 3). (3) Re-word GATES S10
  to "no alert after quarantine". (4) Re-block S10 in `register.ts` until one of (1)–(3)
  lands. Then re-author the fixture with one detection per poll, so the claim cannot rest
  on batching. Nothing else in S7–S16 carries a `blockedBy` (S13/S14 authored, S15
  `provenBy`; S3's land-cover block is D5's range), so S10 is the only thing between this
  item and its tick. CI-2 rerun on the current register: `--gate=pre-season` under
  `TZ=UTC`/`en_US` and `TZ=Pacific/Kiritimati`/`tr_TR`, byte-identical (45,365 B). Both
  runs exit 0, and `--gate=suite` and `--gate=pre-merge` also exit 0.*
  *2026-10-30 — S10 re-authored to annotate-not-override (data-policy F16, `b3a0e5f`). The withdrawn-alert copy is FD-6.*
- [~] **D7 — Parameter fit.** Spec: GATES §2; ADR-002 D2. Inputs by register id: DS-1 (detections), DS-3 (labels), DS-4 (eps_geo only) in `docs/data/DATASETS.md`; does not start until DS-1 and DS-3 carry a `--check` date (23 E1). Needs: B8 (backfill),
  D1. Grid search (~600 configs) vs EFFIS BA labels; plateau rule; fitted params
  land as versioned config-as-data. **Done when:** GATES §2 acceptance thresholds
  met and the chosen config committed with its fit report.
  *2026-10-11, the machinery landed; the fit itself has not run — there is no DS-1
  backfill and no DS-3 label set (B8 waits on a FIRMS key and a host). `pnpm fit
  --input=<dir> --out=<dir>` is the whole run. Core under `server/src/core/fit/`:
  `fit-params.ts` (`clustering_fit_v1`: the GATES §2 thresholds, the 11 §4 label join
  and hard-negative windows, the size strata, the splits fit 2020–23 / calibrate 2024 /
  test 2025, the plateau tolerances); `effis-perimeters.ts` (DS-3 GeoJSON, the DS-6
  reading rules, every drop counted by reason); `label-join.ts` (exactly one perimeter
  within the buffer and `[FIREDATE − 1 d, FINALDATE + 3 d]` = labelled, two or more =
  ambiguous, none = unlabelled and never a negative); `season-frame.ts` (labels, strata,
  hard negatives within 20 km and 7 days); `fit-clustering.ts` (replays a season
  through the production `clusterBatch` in 60-minute batches); `fit-metrics.ts`
  (pairwise recall, precision over hard negatives only, over-split mean and p95, chimera
  rate, timeline agreement within ±12 h, ARI — per source, cross-source and GEO
  attach-only next to every pooled number, per stratum; a failing or unmeasured bottom
  stratum fails the gate); `fit-grid.ts` (`clustering_fit_grid_v1`: 120 fixed-MODIS cells + 30
  footprint-MODIS cells = 150 × 4 fit seasons = 600 runs, plus the separate ε_geo
  sweep on 2025 GEO rows, recorded as the 11 §9.1 exemption); `plateau.ts` (the
  plateau rule, every word defined in its header: neighbour, stable, acceptable,
  region, inradius, width, centre, ties, and no fallback when nothing is acceptable);
  `test-season.ts` (the touch-once lock: `--touch-test-season` plus a ledger keyed on
  the DS-1/DS-3 file hashes); `dataset-readiness.ts` (the 23 E1 refusal, read from
  `DATASETS.md`); `fit-run.ts`; `fit-report.ts` (`fit-report.json`, `fit-report.md`,
  and the unwired `clustering-params-v2.candidate.json`, `active: false`). Adapter
  `server/src/adapters/fit/fit-input-dir.ts`; CLI `server/src/app/fit-cli.ts`. Without
  `--synthetic` the CLI refuses until DS-1 and DS-3 carry a dated `--check` row; ε_geo
  runs only when DS-4 is checked. Tests: hand-computed metrics on a ten-row season, the
  plateau ties and the empty case, the label join's edges, and one end-to-end synthetic
  fit through the CLI (selects `modis_footprint/v1.25/t48`, then touches the test
  season once and is refused the second time).*
  *2026-10-30 — the 18 FIT_DECISIONS are ratified with two pre-registered revisions (data-policy D7, `523efdd`). Left: the real fit run on DS-1/DS-3.*

  *What remains is data and a decision, not code: DS-1 backfilled and `--check`ed (B8),
  DS-3 fetched under a pinned plan and `--check`ed, DS-4 planned (its input file shape
  is provisional); then `pnpm fit` for real, a founder read of the report and of the
  decisions it lists (`FIT_DECISIONS`), one `--touch-test-season` run, and committing
  the selected config as `clustering_params_v2` with its report — the step that ticks
  this item.*
- [~] **D8 — QA metrics harness + weekly report.** Spec: A2 (shadow definitions);
  A11 formulas. Needs: D1. Shadow-PCR/PLB + FER/FLR/DAR computed from the shadow
  pipeline; weekly job. **Done when:** one real weekly report generated.
  *2026-09-03, landed (the pure half): `server/src/core/qa/` — `qa-metrics-params.ts`
  (`qa_metrics_v1`, digest `43e53e7c`), `rate.ts`, `quantile.ts`, `grid-zones.ts`
  (the CP1 synthetic 10 km lattice, 74×62, pinned as literal degrees rather than
  derived through `Math.cos`, which ECMAScript does not require to be correctly
  rounded), `shadow-pcr.ts`, `shadow-plb.ts`, `fer.ts`, `flr.ts`, `dar.ts`. 161
  tests; the five metrics' JSON output is byte-identical under
  `TZ=Pacific/Kiritimati LC_ALL=tr_TR.UTF-8`. Every function returns the numerator
  and the denominator alongside the rate, and `rate` is `null` rather than 0 when
  the denominator is — a metric with no population is not a passing metric.*
  *2026-10-30 — `qa_weekly_report_v3`, ISO-8601 UTC week, ratified (thresholds-ops D8-week, `357b6d3`). `season_bounds` stays open.*

  *Two things the write-up assumed and the documents disproved: **FLR and DAR are
  both defined**, in GLOSSARY §8 (FLR "≥ 3 lifecycle direction reversals within 48 h
  ÷ active events", flag + review with no numeric gate; DAR "Duplicate Alert Rate",
  ≤ 5% shadow → ≤ 1% steady). No definition had to be invented. **CER and ZAP** are
  in the same register and are **not** in D8's list, so they are not implemented —
  stated here so the omission is deliberate rather than discovered later.*

  *One document defect found, not silently worked around: **ADR-002 A2.3(3)
  contradicts itself.** It says the 14-day-unobservability closures are "excluded
  from the FER numerator … so the fallback can never be used to flatter the FER
  metric" — but removing them from the numerator only, while leaving them in the
  denominator, **lowers** FER, which is exactly the flattery the sentence forbids.
  The intent was taken as normative (the class leaves the whole population, and the
  excluded ids are enumerated in the result), and the literal reading is one version
  bump away behind the config key `fer.excludeUnobservableClosures`. A founder's
  ruling is owed on which text is wrong.*

  *Done-when unchanged and still unmet: a real weekly report needs a live season.
  What remains is wiring, and each input the shadow pipeline must produce — down to
  `available_at` being the poll time of the first poll that returned the row, **not**
  `acq_ts` — is typed at the module boundary.*

  *2026-09-23 — impure half code-complete, uncommitted: migration 011
  (`qa_weekly_reports`, PK week + metrics version + report version, a different digest
  under the same versions is refused), `pg-qa-report-store.ts`, pure builder
  `core/qa/weekly-report.ts` (byte-stable canonical JSON + Markdown, TZ/locale-proof),
  CLI `pnpm --filter server qa-report` (`--week=YYYY-Www` | `--from/--to`), and an hourly
  worker loop `qa_weekly_report` that builds the last closed ISO week once. DAR and
  Shadow-PLB (first two stages) are measured; Shadow-PCR, FER and FLR ship as
  `unavailable` with a reason (no EFFIS perimeter store, no lifecycle transition log).
  Open: week boundary (ISO/UTC assumed, unratified), DAR instant (`decided_at`), season
  bounds. The 11-test integration suite has not run (no Docker).*
  *2026-09-26 — FER and FLR measured. Migration **020** (numbered 019 on its branch, renumbered at the merge with the digest purge's 019) adds `fire_event_transitions`,
  written by an `AFTER INSERT OR UPDATE OF status` trigger on `fire_events` (every writer
  logs; creation rows included; `max_frp_mw` and hull ha recorded as of the transition), and
  `lifecycle_log_origin`. `core/qa/lifecycle-metrics.ts` feeds the existing `fer()`/`flr()`:
  unavailable for any week the log does not cover (FER from − 72 h, FLR from − 48 h);
  FER grades declarations in the window shifted back 72 h so each had its full re-attach
  window (a report built at Monday 00:00 cannot see Wednesday); a second closure of one event
  gets `#2` instead of throwing; `isLargeEvent` judges the recorded facts; tombstones are left
  out of FLR (a merge is undated). Report config `qa_weekly_report_v2`, open decisions
  `fer_declaration_window`, `flr_tombstones`, `fer_large_fuel`. The reader's SQL passed 16/16
  on PostGIS 3.4.2 outside Docker, with 5 SQL and 5 core mutants each failing a test. Also:
  the "integration tests written, not run" remarks across C9/D8/H4/H8/I2 are stale — CI run
  10 on `ebd2e60` ran all 25 integration files with `FIRE_WATCH_REQUIRE_DOCKER=1`, green.
  Shadow-PCR stays unavailable (no EFFIS perimeter store).*
- [x] **D9 — Pure alert-decision function (pulled forward).** Spec: ADR-004 D4
  gating as amended by A16. Needs: D1. Side-effect-free decision fn over
  (event, zone, config) so fixtures can assert alerts years before channels
  exist. **Done when:** S13 stub asserts decisions (no sends).
  *2026-08-29: implemented as `config/alert-gating.ts` (`alert_gating_v1` — the
  thresholds, the A1.11 ladder and the A1.2 priorities as versioned
  config-as-data, so a stored `rule_version` can be read back years later) and
  `alerts/alert-decision.ts` (`decideAlert`, plus `escalationStep`,
  `isInQuietHours` and the A1.12 `chooseNotifyingZone`). The signature is the
  union of the two the docs give — 06 §R3's `(event, zone, alertHistory)` and
  this line's `(event, zone, config)` — because A1.6's parent chain, A1.11's
  watermark and D3's suppression window all need prior state; the state arrives
  already folded by `foldAlertStates`, so the function never learns what a merge
  is. Outcomes are `send | defer | seed | suppress`: there is no all-clear in the
  type, and a lifecycle or score downgrade returns `suppress`. Unticked because
  the S13 half needs D5's fixture harness, which still does not exist; the
  stand-in in `alert-decision.test.ts` drives a zone created mid-scenario over
  three pre-existing fires (three seeds, zero sends) and one that starts
  afterwards. Three things for review: the digest floor **defers** rather than
  drops, since D3 says overflow folds into the 09:00 digest, which makes it the
  tighter-named half of the same window rather than a separate gate; the ladder
  step is the **highest** holding rung rather than a count, which is what bounds
  an event at three escalations per zone for its whole life; and rung 3 excludes
  `archived` on purpose — past T_LINK that path mints a new event with a
  reignition link (D3), and firing both would escalate one fire twice. Two
  numbers a decision needs are not in the schema yet: the previously notified
  score bucket and burned area, which the ladder measures growth against, arrive
  as `LastNotifiedContent` read from the last outbox row's `template_params`
  because the ladder measures what the user was actually told.*
  *2026-09-03: the replay seam now exists. `core/replay/alert-engine.ts` — engine
  name `alert`, registered in `adapters/fixtures/replay-cli.ts` — wraps the
  identity engine and calls the real `decideAlert` and `chooseNotifyingZone` once
  per (zone, event) per poll, so this line's "fixtures can assert alerts years
  before channels exist" is now cashed rather than promised. The S13 half of the
  done-when is met: `server/fixtures/S13/` is authored — a zone drawn over fires
  that are already burning, asserting eight alert rows (a seed per zone for each
  pre-existing fire, one `send`/`first_alert`/`new_fire` for the fire that starts
  after the zone exists, `suppress`/`no_new_ladder_step` for the rest) — and it is
  green everywhere it runs. `--gate=` scopes the register obligation, never
  the run loop, so S13 is already asserted inside CI-1's `--gate=pre-merge` double
  run; its own `--gate=suite` exits 0, and the two-process CI-2 run (`TZ=UTC` vs
  `TZ=Pacific/Chatham`, Turkish locale) is byte-identical.
  Two limits of the seam, stated in `alert-engine.ts`'s header and in
  `server/fixtures/README.md` so a green run is not over-read: scores are fixture
  **inputs** (the `scores` observation array), never computed, because nothing in
  the repo scores an event yet; and the missing outbox pins `lastNotified` to
  `NOTHING_NOTIFIED`, so ladder rungs 1 (score upgrade) and 2 (area doubling) can
  never hold in a fixture — only rung 3, lifecycle worsening, is reachable.*
  *2026-09-07: the second half of D9's D3 obligation is met too. `produceDigest`
  (`core/alerts/digest.ts`), configured by `digest-params.ts`'s `digest_params_v1`,
  runs as a second pass in `alert-engine.ts` once per account per poll, after
  every event that poll has been decided, and folds the deferrals a window
  collects into one digest row per account per window start. That producer was
  S14's only `blockedBy`, so the register entry now reads `null` and the fixture
  is authored and green: fourteen polls, nine events, 154 alert rows, two zones on
  two accounts, and four digests keyed 25 hours apart across the fall-back day and
  23 apart across the spring-forward one. S13 grew from eight alert
  rows to eleven: the three pre-existing fires it seeds now also return in the
  next 09:00 digest, per its updated `asserts` text. Verified end to end: the suite
  runs thirteen fixtures and exits 0, `--gate=pre-merge` and `--gate=pre-season` too,
  and the CI-2 pair (`TZ=UTC LC_ALL=C` vs `TZ=Pacific/Kiritimati LC_ALL=tr_TR.UTF-8`)
  is byte-identical; `pnpm run verify` exits 0 at 140 test files / 2238 tests.*
- [~] **D10 — Data prep: masks + land cover + cloud join.** Spec: A6. Needs: B8.
  Static hot-source mask (backfill + curated seed), WorldCover/CORINE prep,
  hourly cloud-cover join. **Done when:** S3/S4 use real mask data.
  *2026-10-10 — land-cover half built (WorldCover only). `pnpm run geodata:worldcover`
  fetches the 14 ESA WorldCover 2021 v200 tiles over `polling_bbox_v1` (CC BY 4.0,
  `docs/licenses/esa-worldcover.md`), with the box read from `polling-bbox.ts`. It
  decodes the COGs in pure TypeScript (`node:zlib`, no GDAL) and writes class shares on
  a 0.005° grid: a 37 MB `.bin` in the git-ignored `data/worldcover-cache/`, plus a
  committed sha256 manifest, `server/fixtures/worldcover-landcover.json`. Registered as
  DS-7. Parsing, aggregation and lookups are unit-tested offline (18 tests). The D5 S3
  cross-check is recorded under D5: no candidate is ≥ 70 % WorldCover cropland. Not
  done: CORINE (needs an account), the hourly cloud join (needs ERA5/CDS), a runtime
  consumer, and S3/S4 on real mask data. Founder calls: the cell size, the refresh
  rule, whether the runtime reads the `.bin` or a committed lookup, and the S3 reading
  of "agricultural". Unticked.*
- [ ] **D11 — CP1 evaluation run.** Spec: A2 protocol. Needs: D7, D8. Execute the
  protocol, produce the dated report artifact, record go/pause. **Done when:**
  the CP1 report exists and is linked from GATES §4.
- [x] **D12 — Confidence score v0 (the score half of ADR-002 D6).** Spec: 11 §3
  (§3.2 pseudo-probability table, §3.4 feature catalog, §3.5 the hand-set v0
  logistic, §3.6 hard overrides); ADR-002 D6 for the bucket contract. Needs: D1.
  `score_params_v0` as versioned config-as-data; the ten features x1–x10 over an
  event snapshot; the logistic, the buckets (Confirmed ≥ 0.75 / Likely
  0.45–0.75 / Unverified < 0.45) and the static-source override (score 0 +
  `invalidated`), applied outside the formula. **Done when:** the five worked
  examples of 11 §3.5 are asserted as tests, and S5's second half — "stays
  Unverified" — is expressible.
  *2026-09-03: **added because it was missing.** The register carried eleven
  D-track tasks and none of them owned the score: D4 is titled for ADR-002 D6 but
  implements only that decision's *lifecycle* half, so the *score* half — a
  normative decision of the same ADR — had no owner, no wave and no done-when.
  The gap was invisible from `TASKS.md` alone and visible from
  `core/replay/register.ts`, which has been holding three scenarios back
  against a blocker — "nothing in the repo computes a score, so no event has a
  bucket" — that cited an ADR decision because there was no task id to cite. The
  blocker string now reads `D12 — …`, so the register and this file point at
  each other. That is the register working as designed: a
  suite that only knows the fixtures someone wrote can never notice the one
  nobody wrote, and the same is true of a task list. Cost of the omission: S5 has
  been shipping as a deliberately partial fixture, and S3 and S4 are blocked on
  **two** absences (masks and score) where the task list showed only one, D10.*

  *Scope boundary, so this does not silently become D7: the weights here are 11
  §3.5's hand-set v0 and are **not** fitted. Refitting them on the backfill is
  §3.7's work and belongs to D7, which cannot start until DS-1 and DS-3 carry a
  `--check` date. The logistic shape is chosen precisely so the fit replaces the
  weights without changing the score's meaning for its consumers.*

  *Known incompleteness at the input boundary, stated rather than defaulted: x7
  (`x_fwi`) needs EFFIS FWI and x8 (`x_agri`) needs the land cover D10 owes, so
  neither can be computed from anything the repo holds. They are explicit inputs
  to the scoring function, on the precedent already set by cloud cover in the
  lifecycle tick and by `scores` in the alert engine — a fixture states them as
  observations. This means a green score fixture does not demonstrate the agri
  penalty firing on real data, and S3 stays blocked on D10 for exactly that
  reason even after this task lands.*

  *2026-09-03, landed (first half): `server/src/core/scoring/` — `score-params.ts`
  (`score_params_v0`, digest `e920a2f5`: the intercept, the ten weights, the §3.2
  `c_i` table, the bucket floors, and the reading rules the documents leave to the
  implementer — how a polar "overpass" is identified when the archive carries no
  pass id, the GEO 3 h overpass-equivalent bucket, the coherence radius, the edge
  multiple, the score quantum), `features.ts` (x1–x10 over `(detections, context,
  params)`; `ScoringDetection` is deliberately **wider** than `ClusteringDetection`,
  because the score reads confidence and FRP that identity refuses on purpose), and
  `score.ts` (`linearPredictor`, `logistic`, `bucketOf`, `scoreEvent`, and
  `scoreChangeMayNotify`, which compares **buckets** not scores so a score that
  drifts inside a bucket cannot notify). 98 tests. The §3.5 worked examples are
  asserted twice — verbatim from the table, and again with the features as §3.4
  defines them — because the table has four arithmetic defects; they are recorded
  as an errata block in 11 §3.5 and were **not** absorbed by adjusting a parameter.
  The bucket is unchanged in all five rows.*

  *2026-09-03, landed (second half) — **ticked**. `core/replay/identity-engine.ts`
  now calls `scoreEvent` for every reported cluster, so `ReplayEvent.bucket` is an
  answer rather than a `null` placeholder, and `assertPinnedVersions` demands
  `score_params` for the same reason it demands the pass table: a bucket recorded
  under one set of weights asserts nothing under another. Both halves of the
  done-when are met — the five §3.5 examples are asserted, and S5's "stays
  Unverified" is now expressible and expressed. The order was fixture-first, which
  is the discipline `register.ts` exists to enforce: all fourteen buckets across the
  eleven identity/alert fixtures were computed **by hand** from §3.2's `c_i` table and
  §3.4's feature definitions before the engine was run, the engine then reproduced
  all fourteen, and only then did S5's `SCORE` blocker come down. The arithmetic is
  written into `server/fixtures/README.md` under "Score buckets" rather than left in
  a terminal. Two boundary rows to know about: S9 at 0.763809 and S16 at 0.759289
  clear the Confirmed floor by about 0.015.*

  *What the wiring does **not** buy, stated so a green suite is not over-read.
  Three of the ten features are structurally zero in every fixture, and only one of
  the three fails safe: `x_fwi` withholds credit (safe), `x_edge` is unreachable
  because poll rows carry no `scan`/`track` footprint (safe — every pixel resolves to
  its nadir size), and `x_agri` withholds a **penalty**, so a replayed agri-burn
  scores higher than it should. `staticSourceMaskHit` is likewise `false` rather than
  unknown, so §3.6's override cannot fire. That is why S3 and S4 stay blocked, and
  their blocker string was rewritten to say so: the score is no longer the missing
  piece, its mask-derived inputs are. The remaining gap for D7 to close is that
  nothing outside the replay path scores anything — the ingest cycle and the
  detection store still do not persist a score or a bucket.*

  *2026-09-26 (wave G) — the score is written live. Until now the identity pipeline never
  wrote `fire_events.score`, so every live event sat at 001's default 0 and alert
  evaluation saw every one as `below_threshold`. `core/identity/event-scores.ts` scores
  exactly the events whose member set a batch changed (seeds, attaches, merge survivors —
  11 §3.4) with `scoreEvent` under `score_params_v0`, reading the scorer's rows back from
  `detections` inside the batch transaction; `pg-clustering-store.ts` writes the score in
  the same UPDATE as the aggregates. Migration **017** adds
  `fire_events.score_params_version` (D5: a score is a claim only together with its
  weights; NULL = never scored, no backfill; bookkeeping, never bumps `seq`). The
  `live_event_score_unwritten` gap is removed from `ALERT_EVALUATION_GAPS`.
  `pipeline.integration.test.ts` asserts the persisted score, version and on-wire bucket.*

## Track E — WP3 read path (Nov–Dec 2026)

- [x] **E1 — Snapshot endpoint + seq discipline.** Spec: ADR-003 D1 (T1 row) as
  amended by A15 (A1.4/A1.5). Needs: D1. `/snapshot.json` ETag-from-maxSeq,
  `?updated_after_seq` cursor, the set-membership seq invariant enforced in the
  status layer. **Done when:** removal test — an event leaving the set always
  changes the ETag.
  *2026-09-18, not ticked — the code and the removal test are written; the test is an
  integration suite this machine cannot run (no Docker), so the tick waits for a green
  CI run. Landed: migration `004_event_display_tier_seq_discipline.sql` (`display_tier`
  and `inactive_since` as persisted columns, a BEFORE UPDATE trigger that bumps `seq`
  whenever a projected column changes and the writer left `seq` alone, refuses a `seq`
  that moves backwards, and stays quiet on bookkeeping writes; a partial index on the
  active-set predicate ordered by `seq`); `adapters/db/pg-event-status-store.ts` (the
  one transition statement — status, reason, instant, tier, anchor and `nextval` in one
  row) behind `core/ports/event-status-store.ts`; `adapters/db/pg-snapshot-reader.ts`
  behind `core/ports/snapshot-reader.ts` (rows and the global mark from one statement,
  mark over the whole registry incl. tombstones); `core/snapshot/snapshot-builder.ts`
  (the GeoJSON wire shape the web parser guards, `schema_version` folded into the ETag,
  score bucketed never raw, `attribution` from the credits registry — moved to
  `packages/contracts/src/credits.ts` so both ends read one list); `adapters/http/
  problem.ts` (the single RFC 7807 handler: `about:blank`, fixed titles, literal
  `detail`, `instance` = route pattern, `correlation_id` shared with the log line) and
  `adapters/http/snapshot-route.ts` (GET/HEAD, `Cache-Control: public, max-age=0,
  s-maxage=30, stale-while-revalidate=60`, weak `If-None-Match` → 304 before the
  sources query, cursor validated to one non-negative integer and any other query
  parameter refused so the cacheable URL set is path × one integer, CORS `*` GET only,
  no per-IP throttle but an in-flight cap of 8 → 503 + `Retry-After: 1`, a failed read
  → 503 + `Retry-After: 5` with the driver error redacted into the log only). The route
  is served by the API process next to the probes on its own pool (4 connections, 2 s
  statement timeout) so a cold-cache burst cannot starve `/readyz`. The R1 suite in
  `pg-snapshot-reader.integration.test.ts` covers the transition, the merge tombstone
  and the operator invalidation with the writer forgetting `seq`, the display window
  closing, the return, and the bookkeeping write that must *not* move the mark.
  **Known limits:** `seq` is a sequence, not a commit order — a transaction that drew
  100 can commit after 101 was read; harmless while the lifecycle job is the only
  writer and runs serially, and a second writer needs the mark bounded by
  `pg_current_snapshot()` (noted in the reader header, not built). The feature carries
  the public id twice (`id` and `uuid`) because the web parser still keys its store on
  `uuid`; dropping the duplicate is a web-side follow-up. `area_ha` and
  `next_pass_window` are `null` until their producers exist. Not part of E1: nothing
  calls `EventStatusStore` outside its tests yet — the scheduled lifecycle transitions
  (D-track) own that, and until they run every inserted event stays on the map tier
  the column defaults to.*
  *2026-09-23 — "nothing calls EventStatusStore" is resolved in code: live
  lifecycle transitions go through `createPgEventStatusStore`, so `seq` moves from a
  running process (D1/D4). Practically inert until D4's evidence is armed.*
  *2026-09-26 (wave E) — the duplicate id is gone: `properties.uuid` is no longer emitted
  and the web store keys on the public id (`id`). The parser requires the GeoJSON feature
  `id` and its `properties.id` twin and rejects a feature missing either or where they
  disagree; `resolveEvent` reads the store directly instead of building a side index.
  Dropping a field a v1 parser required is a wire break, so `SNAPSHOT_SCHEMA_VERSION` is
  now 2 and the ETag reads `"v2-<max_seq>"` (the e2e origin derives its tag from the
  body's `schema_version` the same way). Fixture `web/public/fixtures/snapshot.json`
  moved to v2 with no `uuid`; the SSE `upsert` frames share `eventFeature`, so they
  dropped it too.*
  *2026-10-18 — ticked. The tick waited on a green CI run of the removal test: CI run
  38319673396 (`c2d4ae0`, job "Migrations against PostGIS", `FIRE_WATCH_REQUIRE_DOCKER=1`)
  passed `pg-snapshot-reader.integration.test.ts` 15/15 inside 301/301 with 0 skipped, and
  the same suite is 15/15 locally on `d2a8278` (colima `fwtest`, `imresamu/postgis:16-3.4`).
  The R1 block covers every exit from the set — lifecycle transition, merge tombstone and
  operator invalidation with the writer forgetting `seq`, display window closing — plus
  the return and the bookkeeping write that must not move the mark. The known limit
  (`seq` is not commit order; a second writer needs the mark bounded by
  `pg_current_snapshot()`) stays open and is not part of E1's Done-when.*
- [x] **E2 — SSE tier (T0).** Spec: ADR-003 D1 (T0 row) + D3 (the 10-min safety
  snapshot). Needs: E1. Ring buffer, 5,000 cap + 503/Retry-After, drain
  semantics, 10-min safety snapshot. **Done when:** replay/gap/reset property
  tests green.
  *2026-09-19 — ticked on the unit suite, which is where the done-when lives: the
  fast-check suite in `core/stream/stream-replay.property.test.ts` drives a D3 client
  through any sequence of registry changes, ring evictions, dropped frames and
  reconnects and checks that it ends on the registry's active set or with
  `needsSnapshot` raised — never silently wrong — plus replay idempotence, seq
  monotonicity, exact ring floor/latest/size, and "every cursor is replay iff within
  `[floor, latest]`, `too_old` below, `unknown` above". Landed: `core/stream/frames.ts`
  (the wire contract — `id:` on event frames only, so `Last-Event-ID` always names a
  `seq`; control frames `freshness|reset|degrade` carry none; `retry:` and the `: hb`
  keepalive); `frame-ring.ts` (1,000-frame ring keyed by `seq`, floor rises on
  eviction, a cursor inside a seq hole means "missed nothing since"); `change-projector.ts`
  (rows → `created|updated|status_changed|merged` against the set the stream last told
  the client; an event leaving the map emits nothing and is forgotten — D3 rule 5);
  `stream-hub.ts` (admission with the 5,000 hard cap → `capacity` and a per-client cap
  → `client_cap`, broadcast, drain with a deterministic `retry:` spread); `stream-pump.ts`
  (the cursor over `fire_events.seq`: seeds from the active set — that read gives the
  cursor, the known set and the ring floor — then reads change pages, projects,
  pushes through the ring and broadcasts; `freshness` on every move and at least every
  30 s, cached for connects; a failed tick leaves the cursor where it was; never
  overlaps); `core/ports/change-reader.ts` + `adapters/db/pg-change-reader.ts` (rows
  past a cursor *whether or not active*, survivor's public id via a self-join on
  `merged_into`, mark and rows from one MVCC snapshot); `adapters/http/stream-route.ts`
  (`GET /api/v1/stream`: 503/`Retry-After: 5` before the seed, 503/60 at capacity,
  429/60 per client, then `retry: 5000`, replay-or-`reset`, cached `freshness`;
  `text/event-stream`, `no-cache, no-transform`, `X-Accel-Buffering: no`, CORS `*`;
  cursor from `Last-Event-ID`, else `?last_event_id=` for the first connection a
  browser `EventSource` cannot set a header on; an unparseable or absent cursor is a
  `reset` — never a 400, which an `EventSource` would retry forever; a client that
  stops reading is cut at 256 KiB unsent; a closed socket releases its hub slot,
  verified under `inject()` and over a real socket); `adapters/http/client-key.ts`
  (one client key for the limiter and the hub); `app/health-wiring.ts` (fourth pool of
  one connection for the serial pump, 2 s tick, 25 s keepalive, first tick not awaited
  so the process comes up with the database down, shutdown = clear timers → drain with
  `retry:` spread 1–10 s → `app.close()` → end pools). The stream is exempt from the
  probe limiter and `no-store` like the snapshot.
  **Where the rest of the row lives:** the 10-min safety snapshot and the 30-min
  hysteresis are the client supervisor's rules (E5); the A1.1 demotion triggers that
  would send `degrade` are E4's; the frame type exists, nothing sends it yet.
  **Notes for E5:** `seq` is global and has holes by design — an event leaving the map
  bumps its `seq` but emits no frame — so under D3 rule 3 every hole costs one cursor
  snapshot; the web `reconciler.ts` assumes contiguous seqs today and must apply
  replayed frames one at a time and treat `freshness.max_seq > client.maxSeq` as
  `needsSnapshot`. A first connection without a cursor gets a `reset` on purpose: the
  client's correct first move is a snapshot, and the stream should not replay the
  world. **Known limits:** the pump polls every 2 s — LISTEN/NOTIFY would cut the
  delivery latency and the idle reads, noted, not built; `SELECT_CHANGES` has a unit
  test against a fake driver but no integration suite yet (the `merged_into` self-join
  and the `seq` ordering deserve one, CI-only here); no per-IP throttle on the stream
  beyond the per-client connection cap; no `degrade` sender until E4.*

  *2026-09-26 (wave G) — open issue found by `app/api.integration.test.ts` (API process
  against real PostGIS). The snapshot reads the database directly; the stream knows only
  what the pump has read (`STREAM_TICK_MS`, 2 s). A client that connects with the
  snapshot's `max_seq` as its cursor within one pump tick of a write is ahead of the
  buffer and gets `reset` reason `unknown` (`frame-ring.ts` describes `unknown` as "made up
  or the database went backwards", which misses this case), refetches, and can be reset
  again until the pump catches up. Candidate fix: a cursor ahead of the buffer triggers one
  shared catch-up read before the answer. ADR-003 design call, not made; the test waits for
  the pump (`streamCaughtUpTo`) and keeps its `not.toContain('event: reset')`.*

  *2026-10-13 — the `SELECT_CHANGES` known limit is closed: an integration suite now
  exists, `server/src/adapters/db/pg-change-reader.integration.test.ts` (14 tests, same
  Testcontainers harness and `FIRE_WATCH_REQUIRE_DOCKER` convention as the snapshot
  reader's). It covers the mark (empty registry reads as 0 with the no-change marker, a
  cursor at the mark is empty, the mark equals the snapshot's and is global across a
  short page), `seq` ordering (inserts in order, an update moves the row behind every
  earlier write via 004's trigger, a bookkeeping write moves nothing), the exclusive
  cursor, rows leaving the map (tier change, invalidation and merge all surface as
  changes), the `merged_into` self-join (survivor's public id not the bigint key, several
  losers into one survivor, one hop only — a survivor merged later neither re-emits nor
  re-points its losers) and paging (limit caps the page, paging from the last row's `seq`
  until a short page visits every row exactly once across `seq` holes, an even split ends
  with an empty page). Run on colima `fwtest`: 2 files (with the snapshot reader's suite),
  29/29 passed. No bug found.*
- [~] **E3 — R2 static mirror (T2) + age monitor.** Spec: ADR-003 D1 (T2 row) as
  amended by A15 (A1.2 — the flip is client-side, never a Worker route);
  14 E-minor. Needs: E1. Upload job, second hostname, object-age monitor.
  **Done when:** killing origin in staging leaves T2 serving fresh-enough data
  with the age alarm quiet.

  *2026-09-23 — code complete to staging, uncommitted, not deployed. The worker pushes the
  exact API snapshot bytes to R2 every 60 s as one signed atomic PUT (`public, max-age=0,
  s-maxage=30`, `x-amz-meta-generated-at`) via a hand-written SigV4 signer
  (`adapters/storage/s3-sigv4.ts`, AWS vectors + properties, no new deps); the age monitor
  HEADs the public T2 URL every 60 s and takes age only from job-written metadata or
  Last-Modified (the F4 lesson). Wired in the worker, off with a logged reason unless the
  `FIRE_WATCH_R2_*` group is set. Open: bucket-bound hostname and its header echo, bucket
  and EU jurisdiction, token, budgets (300/900 s), no T2 copy of the freshness report,
  and a live push hiding a frozen ingest (the F4 open point).*
- [~] **E4 — `/api/client-config` fleet control.** Spec: ADR-003 D1 (server-side
  transport control) as amended by A15 (A1.1 demotion triggers; A1.3 renames the
  route `/api/v1/client-config`). Needs: E1. Poll intervals, tier demotion flags,
  Esri-toggle kill. **Done when:** changing config moves the test fleet without
  deploy.
  *2026-09-19 — code landed, deliberately unticked: the done-when is a fleet
  observation and there is no host, so no test fleet (tick after the first staging
  flip is watched, alongside E6). What is proven locally, in `app/health-wiring.test.ts`
  over a real `createStreamHub` and a real controller on a `VirtualClock`: a full hub
  or five sustained minutes of lag/CPU flips the document to `poll`, every open stream
  hears exactly one `degrade` frame (`capacity` | `load`) and is closed, `/api/v1/stream`
  answers `503` + `Retry-After: 60` until re-offered, and the re-offer after 30 clear
  minutes is one log line with nothing pushed. Landed: `packages/contracts/src/
  client-config.ts` (the three-field wire document and the poll-interval bounds the
  web client already enforces — rebuild `dist`); `core/transport/demotion.ts` (pure
  step function: trigger 1 reads *at* the cap because the hub refuses admission there
  — the count never exceeds it; sustained windows run from the first over-threshold
  sample, a `null` reading is "no evidence"; 30-min re-offer window resets on any
  excursion; `sseEnabled: false` pins `poll` and announces nothing); `adapters/system/
  event-loop-lag.ts` (`monitorEventLoopDelay` p99 per window, resolution subtracted)
  and `host-cpu.ts` (host busy fraction from `os.cpus()` deltas — host, not process:
  one VM shared with Postgres and the worker); `adapters/http/client-config-route.ts`
  (`Cache-Control: public, max-age=30`, no SWR — it would let the edge serve the
  pre-flip document past L-2's one-TTL bound — no ETag, CORS `*`, any query string
  → 400 so `?_=` cannot bust the edge); `stream-route.ts` gains `offered()`;
  `health-wiring.ts` runs the 5-s sampler and `createTransportWatch`. Env:
  `FIRE_WATCH_SSE_ENABLED` (operator kill = env change + restart, no live toggle
  surface), `FIRE_WATCH_CLIENT_POLL_INTERVAL_MS` (default 45 000),
  `FIRE_WATCH_STATIC_SNAPSHOT_URL`. Not in this slice: the Esri-toggle / imagery
  block (ADR-001 A1.3) — it is G6's, and the document is additive.*
  *2026-09-26 (wave F) — `event-loop-lag.test.ts` read `null` at load avg ~150: it
  assumed the libuv timer behind `monitorEventLoopDelay` fires inside fixed 30–60 ms
  windows (and the first firing only sets a baseline). The sampler now takes an
  injectable histogram factory; the arithmetic (resolution subtracted, reset per
  reading, clamp at 0, null when stopped/empty) is pinned against a scripted histogram,
  and the one real-histogram test waits on the histogram's own count instead of a fixed
  window.*
- [x] **E5 — Client reconciler + transport supervisor.** Spec: ADR-003 D3 as
  amended by A15 (A1.5/A1.6); CI-7/CI-8; 14 M1/S15. Needs: E1. Framework-free
  core, five rules, 30-min hysteresis, server-time offset, cursor-mode
  full-snapshot cadence; fast-check suites incl. S15 (cursor-only removal
  convergence). **Done when:** CI-7/CI-8 + S15 green.
  *2026-09-19 — code landed, deliberately unticked: CI-8 and S15 are green on the
  unit suite; CI-7 ("the full e2e suite passes with SSE disabled") has no suite to
  run yet — that is E6's polling-only e2e, so E5 ticks with E6's first green run
  with `sseEnabled: false`. Landed under `web/src/core/` (framework-free, cruised):
  `store/reconciler.ts` (the five D3 rules as pure reducers over `ReconcilerState`
  — snapshot is set authority, `seq` is version authority; a full snapshot removes
  an absent event iff `snapshot.maxSeq > stored.seq`, else notes the absence and
  removes on the second consecutive one; deltas/partials upsert iff `seq` is
  strictly newer and never delete; a stale-create floor `settledSeq` refuses an
  unknown id — or an un-tombstoning copy — at or below the last settled seq, so a
  late frame cannot resurrect what a snapshot proved gone; `mergedInto` tombstones
  sit outside set reconciliation and age out on the *server* clock after 24 h; a
  skipped seq raises `needsSnapshot`, no buffering); `store/store.ts` (the one
  `dispatch`, listeners fire only on exposed change); `feed/server-time.ts` (A1.6
  offset from `Date` headers, the only clock `generated_at` is compared against);
  `feed/polling-feed.ts` (T1: ETag/304, cursor `?updated_after_seq=` partials, full
  snapshot every 10 min; T2 static copy); `feed/sse-feed.ts` + `stream-frames.ts`
  (T0, one event per frame, `?last_event_id=`); `feed/supervisor.ts` (pure reducer
  `BOOT → POLLING → SSE_CONNECTING → SSE_LIVE`, silent drop back to polling with a
  30-min re-offer hold, A1.2 flip to `STATIC_FALLBACK` on three unusable origin
  answers spanning two intervals or one stale snapshot, 30-min continuous-healthy
  recovery, `wake`/`online` force a full refetch); `feed/feed-coordinator.ts`
  (carries the effects out); `feed/client-config.ts` (E4's contract). CI-8 is
  `store/reconciler.property.test.ts` (17 properties: no `seq`/floor/anchor
  regression, snapshot and delta idempotence, batch order-insensitivity, stream-
  vs-batch equivalence, gap detection exactly on a skip, no zombies at or below the
  set evidence, no flicker-delete, tombstone age-out) and
  `feed/supervisor.property.test.ts`; S15 is `feed/cursor-client.property.test.ts`
  (a removal is invisible to cursor polls, lands on the next full fetch, never
  resurrects). One real bug the suite found: the un-tombstone branch of the
  stale-create guard classified against the in-batch draft, so a batch carrying
  `a@2 tombstone` and `a@3 active` under floor 3 landed differently by array order;
  it now classifies against the pre-message state (pinned as an example test).
  Facts to keep: `seq` has holes by design (a removal bumps it and emits no frame),
  so each hole costs one cursor snapshot; the web defines its own wire types and
  never imports `server/`.*
  *2026-09-22 — ticked. CI-7 now exists and is green: `web/e2e/polling-only.e2e.ts`
  drives the built bundle (`web/dist`) in a real headless Chrome against a scripted
  loopback origin whose `/api/v1/client-config` says `transport: "poll"`, so the whole
  run is T1 and nothing else. Six scenarios, all green on four consecutive runs
  (~65 s each): the boot handshake (client-config, then one unconditional full
  snapshot); the cadence (cursor `?updated_after_seq=` polls one interval apart,
  unconditional first, `304` on the tag, the full and cursor ETag slots never crossed);
  change propagation (a status flip, an arrival and a removal — with the S15 rule
  visible at the wire: the cursor answer that omits the removed event does not remove
  it, the next full fetch does); permalinks (a row click lands on `/event/<id>`, and
  the merged tombstone `fw-2026-z7c3f` resolves to its survivor with the URL
  replaced); the honest clock (a stopped pipeline banners with the instant it stopped
  and keeps bannering across `304` revalidations, a fresh origin banners nothing); and
  A1.2 (a `503` streak flips the client to the static T2 copy with the list intact and
  no error surface). Every scenario also asserts `/api/v1/stream` was never requested
  and that `EventSource` was never constructed, at the network log and at the browser
  API. What CI-7 covers is therefore every feature that exists today — the suite must
  grow with each F-track surface; visual regression (08 §5.7.4) is not in it.*
- [~] **E6 — Polling-only e2e + T2 failover demo.** Spec: IP WP3 DoD. Needs:
  E1–E5. **Done when:** both demonstrated in staging and recorded.
  *2026-09-22 — first half landed, deliberately unticked: the polling-only e2e suite
  is green (see E5's note and CI-7), but the done-when is "both demonstrated in
  staging and recorded" and there is no host. `web/e2e/` holds the harness
  (`browser.ts` — browser resolution: `FIRE_WATCH_E2E_BROWSER`, then the build
  `puppeteer-core` pins, then any browser in the puppeteer cache, then a system
  Chrome; `origin.ts` — the scripted loopback origin serving `web/dist` plus the five
  runtime routes; `fixture.ts` — the shipped fixture time-shifted and mutated;
  `page.ts` — one browser context per scenario, every off-origin request aborted, the
  `EventSource` constructor counted, deadline-bound condition waits) and the spec.
  Wiring: vitest project `e2e`, root script `test:e2e` (builds the web app first),
  root tsconfig reference, the wall-clock-ban exemption for `web/e2e/**`, and a CI
  job `e2e` that installs the pinned `chrome-headless-shell` into a keyed cache and
  falls back to the runner's Chrome with a warning. `puppeteer-core` ships no binary
  and the install is `--ignore-scripts`, so no job that never opens a browser pays for
  one. The T2 failover demo is the remaining half.*
  *2026-09-25 — T2 failover demo automated: `web/e2e/t2-failover.e2e.ts` (origin → 503 mid-session; stand-in R2 mirror `web/e2e/harness/mirror.ts` serving E3's object byte-exact; ADR-003 flip streak/span, preflight + 304 revalidation, honest-clock banner on the mirror `generated_at` without 304 re-anchoring, return to T1 only after hysteresis; shared world clock, no sleeps). Bucket CORS prerequisite: AllowedHeaders `If-None-Match`, ExposeHeaders `ETag`, `Date`. Done-when still needs the staging origin + real R2 recording. Findings: frozen ingest with a live push job looks fresh on T2; full host outage (no assets) not covered.*
  *2026-09-25 — load flake fixed: every deadline in `web/e2e/t2-failover.e2e.ts` is its client-derived bound × `LOAD_MARGIN` (default 4, env `FIRE_WATCH_E2E_LOAD_MARGIN`); no assertion weakened; added a load-independent timeliness check (failed polls before the first mirror read ≤ `STATIC_FLIP_STREAK + 1`); the e2e project runs files serially. Full `pnpm run test:e2e` green twice at load avg ≈ 9–12 (137 s, 155 s; previously flaked and took 920 s).*
  *2026-09-25 (wave C) — revalidation hangs traced: (1) product — a fetch or body that never settled held the polling loop forever (status stayed live, no T2 flip); `polling-feed.ts` now has `REQUEST_TIMEOUT_MS` = 60 s per request including the body, refetchNow/stop abort in-flight requests, 304/error bodies are drained (the CDP "ERR_ABORTED" on every cursor 304 was an unread body, not an abort). (2) harness — `until()` bounds every probe and reports probes/longest gap/CPU/major faults; `launchBrowser` raises `protocolTimeout` above the longest `waitForSelector`. (3) host — one failure showed a 268 s gap between synchronous probes (the Node process not scheduled; swap 9.0/10.2 GB).*


## Track F — WP4 map frontend (Nov 2026–Jan 2027)

- [x] **F1 — Preact shell + signals (`ui/`).** Spec: ADR-005. Needs: E5.
  *2026-09-22 — ticked. The shell is live, not scaffolded: `web/src/ui/app.tsx`
  is the single `LocationProvider` + `Router` over five routes (`/`,
  `/event/:id`, `/settings`, `/about`, `/credits`, default → home), and
  `web/src/boot.ts` wires store ↔ feeds ↔ supervisor ↔ UI and calls
  `coordinator.start()`, so the shell renders from the E5 reconciler rather than
  from a fixture. Signals carry the four cross-cutting states that would
  otherwise be prop-drilled through the map pane — `ui/age-window.ts`,
  `ui/map-camera.ts`, `ui/map-pane.tsx`, `ui/theme.ts` — while everything
  decidable stays in `ui/logic/` as pure functions with unit tests
  (`layout`, `theme`, `time`, `place`, `onboarding`, `credits`,
  `event-resolution`). The CI-7 e2e suite drives this shell end to end, which is
  what makes the tick evidence rather than inspection.*
- [x] **F2 — MapLibre controller + LayerRegistry (`map/`).** Spec: ADR-005 D4;
  B6/B7 outcomes. Needs: F1.
  *2026-09-22 — audited: the code exists and both B-track outcomes are honoured,
  but the tick is held. `map/layer-registry.ts` is the declarative registry with
  its own unit test; `map/geojson.ts` sets `promoteId` so feature state survives
  a source refresh (B6) and the registry is idempotent under a style reload
  (B7), which is what `map-controller.ts` relies on when it re-applies fire
  images, fire layers, the current snapshot and the selected feature state on
  every `style.load` — including the one a theme switch causes, where
  `setStyle(..., { transformStyle: preserveFireStyle })` keeps the fire layers
  across the swap. Held because CI-7 surfaced two robustness defects in the
  controller itself: `setSelected`/`setFeatureState` run with no
  `isStyleLoaded()` guard (the e2e suite currently has to expect "Style is not
  done loading." as known page noise), and a denied WebGL2 context makes every
  `readViewport()` throw inside the library, once per store push, instead of
  degrading to a list-only page. Neither is a registry bug; both are the
  imperative shell missing a guard. Tick when they are fixed and the e2e suite
  no longer allowlists the error.*

  *2026-09-22 — ticked; both defects are fixed and the condition above is met
  literally: `EXPECTED_PAGE_ERRORS` in `web/e2e/polling-only.e2e.ts` is now the
  empty array, so every scenario demands a silent console rather than tolerating
  a named error.

  The fix is one idea applied twice, and it is not an `isStyleLoaded()` guard.
  Both defects were the same category error — asking the map a question it has
  no frame to answer. A MapLibre `Map` that was refused WebGL2 returns early in
  its own constructor, so `style` is never created and the transform is never
  built; every `getBounds()` against it throws from inside the library. So the
  controller stopped assuming a frame exists: `readViewport()` returns
  `MapViewport | null`, latches `frameUnavailable` on the first throw, and marks
  `fw:map-unavailable` once. Every caller now branches on that null instead of
  on a state flag, and the branch is chosen per caller rather than blanket-early-
  returning: `pushDetections` returns **without clearing the sources**, because an
  empty collection is a claim about a frame nobody measured; `pushFireEvents`
  pushes unconditionally, because the event set does not depend on the viewport;
  `onViewportChange` and the hash `replaceState` are skipped, because there is no
  viewport to publish; `flyTo`/`flyToEvent` are no-ops. Selection uses
  `map.getSource(...) === undefined` as its guard — `getSource` is null-safe in
  6.1.0 while `setFeatureState`/`removeFeatureState` are not, so the source's
  presence, not the style's load flag, is the precise precondition.

  No `map.on('error')` handler was added. `Evented.fire` console-errors an
  unlistened `error` event, and MapLibre *fires* `GPUInitializationError` rather
  than throwing it, so a listener would silence the one console line that tells a
  reader's browser why the map is missing — the e2e scenario asserts that line is
  still printed, as the single allowed message on that path.

  One more defect surfaced while proving this, in `ui/map-pane.tsx`: the lazy
  import ended in a trailing `.catch(() => {})`, which covers the fulfilment
  handler as well as the import, so every fault in map setup was being filed as a
  slow network and left no trace. The handler moved into `then`'s second
  argument, where it sees only the import rejecting. That is why the defect was
  invisible on the cold-permalink path and only appeared on a row click.

  Proof is a seventh CI-7 scenario, "serves a browser that refuses the map a
  WebGL context": the harness overrides `HTMLCanvasElement.prototype.getContext`
  before any script runs, the scenario asserts the premise
  (`getContext('webgl2') === null`), then that the list renders, that
  `fw:map-unavailable` is marked exactly once, and that a row click still reaches
  the detail page. The `--enable-unsafe-swiftshader` launch flag stays: it is the
  baseline a real reader's browser has, and removing it would quietly move all
  seven scenarios onto the degraded path. `pnpm run test:e2e` — 7 passed (7).*
- [x] **F3 — Event list/detail + permalinks.** Spec: IP WP4; ADR-002 D4.
  Needs: F1. `/event/:id`, `mergedInto` `replaceState` redirect, URL-hash
  viewport, list view as peer surface (A7). **Done when:** merged-id permalink
  test green.
  *2026-09-22 — ticked; the done-when is met twice over, at two different
  levels. Unit: `web/src/ui/logic/event-resolution.test.ts:20` — "redirects a
  merged tombstone to the survivor path" — pins the pure decision
  (`redirectTargetFor` returns `null` for self-resolution and for an unknown id,
  a path only for a genuine merge, so a tombstone never bounces and an unknown
  id renders not-found instead of redirecting). End-to-end: the CI-7 scenario
  "opens the detail page from a row, and resolves a merged permalink to its
  survivor" drives a real browser from the list row to the detail page and then
  loads the tombstone id directly. `pages/event.tsx:88` performs the redirect as
  `route(redirectTarget + window.location.hash, true)` — replace, not push, so
  Back leaves the survivor page instead of ping-ponging, and the map hash
  survives the hop. Viewport state round-trips through `map/hash.ts`
  (`parseMapHash` on boot, `formatMapHash` on `moveend` via `replaceState`), and
  the list is a peer surface, not a map overlay: `ui/event-list.tsx` renders from
  the same store on `/` and `isMapRoute` decides only whether the map pane
  mounts.*
  *2026-10-27 — two cold-load fixes on branch `fix/web-cold-load-geolocation`.
  (1) A cold permalink open no longer flashes "not found" before its first
  snapshot: `eventPageState` (`ui/logic/event-resolution.ts`) says not-found
  only from a fresh, live snapshot that lacks the id; before the first snapshot
  the page is `loading` (`aria-busy`, the existing `loading` string), and a
  failing feed or a snapshot under the stale banner is `unavailable` — new key
  `eventUnavailable` ("could not load"), bg draft in `PENDING_FOUNDER_REVIEW`.
  The client has no per-event fetch, so the snapshot is the only thing that can
  vouch for an absence. (2) No automatic geolocation: the map controls' mount
  effect that asked for a position on a first visit is gone (07 §5.9.1 — a
  location request only as the answer to a press of the locate control);
  `shouldOfferLocation` is removed and `hasCameraHash` is now unused in
  production. Tests: `pages/event.test.tsx`, `map-controls.test.tsx` (mounted,
  no call on mount), and `web/e2e/cold-load.e2e.ts` — a held snapshot shows
  `loading` then the event with no not-found state ever rendered, a 503 streak
  shows "could not load", a first visit makes zero Geolocation calls and one
  press makes exactly one. The CI-18 sweep's event ready-selector now skips the
  loading state.*
- [x] **F4 — Honest-clock staleness UX + degraded banner.** Spec: ADR-005; A12
  §3b copy. Needs: F1, E5. Single-slot banner, freshness chip + "[?]" target,
  frozen-state label. **Done when:** copy strings come from the GLOSSARY tables
  (CI-11 lintable), not hardcoded.
  *2026-09-22 — audited: the surfaces are built and the done-when is all but
  met. `ui/status/` has the single banner slot (`banner-slot.tsx` +
  `pick-banner.ts` with its unit test, so at most one banner is ever chosen and
  the choice is a pure function), and `freshness-chip.tsx` carries the "[?]"
  target as `href="/about#data-freshness"`. Copy is not hardcoded: it comes from
  the typed catalogs, and `core/i18n/glossary-sync.test.ts` renders every frozen
  template with sentinel substitutions and asserts each literal fragment appears
  byte-exact in `docs/GLOSSARY.md` (§2, §3, §3b, §5.2) — that is the CI-11
  lintability the done-when asks for. Not ticked because of one honesty gap
  found while building CI-7: the snapshot-age staleness trigger is unreachable
  as long as the origin keeps answering 304, so the banner that should announce
  a frozen pipeline can stay silent while the data quietly ages. Whether that is
  dead code, already covered by `/api/health/freshness`, or a genuine bug is
  under investigation; the tick waits on the verdict.*
  *2026-10-30 — ticked: VIIRS quiet after 36 h as a layers-panel note, 10-min report-age budget so a stale report cannot clear a banner (thresholds-ops F4-a..c, `3b65cf1`).*

  *2026-09-22 — verdict: **a genuine bug, and a narrower one than the note
  feared.** The worry splits in two, and the halves have different answers.

  On **T1** the trigger is indeed unreachable, but 304 is not why:
  `server/src/adapters/http/snapshot-route.ts:119` builds every 200 with
  `generatedAt: deps.clock.now()`, so a frozen pipeline answering from the
  origin still stamps `generated_at` as "now". Nothing a live origin can send
  ages. That half is **covered by `/api/health/freshness`** — the report's own
  rows age, `pick-banner.ts` `staleSince()` reads them, and CI-7's "banners a
  stopped pipeline with the instant it stopped" drives exactly that path
  (`web/e2e/harness/origin.ts` says so in its own docstring). Same reasoning
  retires ADR-003 A1.2's second flip condition ("one fetched snapshot older than
  the T2 freshness bound") on T1: `supervisor.ts` `isStale()` is live code, but
  only a T2 body can trip it.

  On **T2** the snapshot can honestly age — the static copy is whatever the
  `snapshot-push` job last wrote, and a dead push job behind a live CDN freezes
  it — and there the trigger was genuinely disabled.
  `web/src/core/feed/polling-feed.ts` `settle()` computed `const full =
  request.slot !== 'cursor'`, which is true for the `'static'` slot too, so
  every static `304` emitted `snapshot-confirmed` with the response `Date` and
  `reconciler.ts` `applyConfirmation` re-anchored `lastSnapshotAt` to "now" on
  every poll. That is the dangerous case and not the safe one: the client is on
  T2 *because* the origin is unreachable, so the freshness side-poll throws and
  is swallowed, the last report received stays authoritative (`store.ts` dedupes
  by `generatedAt`), and `feedStatus` reads `live` because T2 status follows the
  static fetch alone. All three signals silent while the map shows yesterday.
  Fixed by emitting `snapshot-confirmed` only for `request.slot === 'full'` —
  the origin's answer — which is precisely what
  `packages/contracts/src/freshness.ts:89` says the trigger exists for. Origin
  confirmations are kept: without them a quiet night on a healthy origin would
  banner falsely, which is the opposite failure and is now its own test.

  Reachability is pinned by `web/src/ui/status/pick-banner.reachability.test.ts`
  — real store + polling feed + supervisor + coordinator, scripted `fetch`,
  origin goes dark, the supervisor flips to T2 on its own, the CDN answers 304
  for a quarter of an hour, and the assertion is the banner `pickBanner` picks.
  Its sibling case holds thirty minutes of a quiet healthy origin at no banner.
  Adapter-level: "a static 304 confirms nothing: a cache hit is not a live
  pipeline" in `polling-feed.test.ts`.

  Still not ticked — two staleness-honesty gaps surfaced by this investigation
  are founder decisions, not code:
  (1) nothing ages a freshness **report**. `staleSince()` trusts whatever report
  is in the store however old it is, and `store.ts` drops a repeat by
  `generatedAt`, so a frozen cheerful report stays authoritative indefinitely.
  Contracts define no budget for report age, and inventing one is a threshold
  decision.
  (2) `snapshot.sources[].lastObservedAt` is parsed (`parse-snapshot.ts`) and
  carried on `stream-freshness`, then discarded: `store.ts` drops
  `message.sources`, `applySnapshot` ignores `snapshot.sources`, and `StoreState`
  has no `sources` field. The per-source "last seen" the wire already delivers
  reaches no surface, and giving it one needs both a threshold (VIIRS overpass
  cadence) and copy.*
  *2026-09-25 — gap (2) plumbed: `snapshot.sources[].lastObservedAt` and the stream `freshness` frame's rows reach `StoreState.sources` (newer-wins per source, so a CDN-cached snapshot cannot pull recency backwards; `null` never overwrites; an omitted source is kept; a no-op message stays a no-op). `core/store/source-staleness.ts` adds pure `staleSources()` over server time with `SOURCE_STALENESS_THRESHOLDS_MS` all `null` (unarmed); nothing renders it. Arming = one threshold + copy, both founder decisions (VIIRS threshold first; chip row vs banner slot). Gap (1), the report-age budget, unchanged.*
- [x] **F5 — i18n `bg`/`en` typed messages.** Spec: ADR-005; A12. Needs: F1.
  Incl. place-name localization scope. **Done when:** CI-10/CI-11 lint runs over
  message catalogs.
  *2026-09-22 — audited: the catalogs are done, the gate is half-built. Both
  `core/i18n/bg.ts` and `en.ts` implement one `Messages` type, the locale is
  resolved in `core/i18n/locale.ts`, and place-name scope is decided in
  `ui/logic/place.ts` with tests. CI-11 is effectively covered by
  `glossary-sync.test.ts` (see F4). **CI-10 is not:** the never-send lint lives
  in `server/src/core/alerts/never-send.ts`, and `web` may not import `server`
  (CI-9 forbids it), so the banned-vocabulary and quote-only rules run over
  alert text only — while GATES CI-10 says "Rendered alert/**UI** templates".
  The fix was a move, not a rewrite.*

  *2026-09-22 — ticked; both gates now run over the catalogs, and the CI-10 half
  found real defects on its first run. The lint moved to
  `packages/contracts/src/never-send.ts` byte-identical apart from a header
  paragraph (it was pure and importless, so nothing else had to change), is
  re-exported from the package barrel, and `server/src/app/alert-wiring.ts` —
  its one real importer — now takes it from `@fire-watch/contracts`. No
  compatibility shim: nothing is published, so there is one home and one import
  path. Two dependency-cruiser rules were **tightened**, not loosened, to
  re-assert what the module lost by leaving `server/src/core`: a new
  `contracts-is-platform-neutral` (node builtins banned outside the deliberate
  `node.ts` subpath) and `no-dev-deps-in-shipped-code`, whose glob was
  `^(server|web|packages)/src/` and so matched `packages/src/` — a path that does
  not exist, meaning no package source was ever under it.

  The gate itself is `web/src/core/i18n/never-send-catalog.test.ts` over
  `catalog-render.ts`. Coverage is a guarantee rather than a habit: the walker
  **throws** on a template function whose arguments are not registered and on a
  leaf shape it cannot render, so a message added tomorrow is either linted or a
  red build; a further test asserts the walk reached every top-level key, and
  another that both catalogs render to the same set of paths, so copy present in
  `bg` and missing from `en` fails. All 84 paths, both languages, branch-y
  messages once per branch. `FROZEN_HONEST_COPY` needed **zero** additions.

  CI-11 is satisfied as GATES defines it — `glossary-sync.test.ts` freezes the
  §3 ladder (6 `lifecycle.*` + 7 `status.*`) plus §2/§3b/§5.2 copy. The other 63
  paths (`nav.*`, `settings.*`, `mapControls.*`, …) carry no frozen-wording
  assertion because they appear in no glossary section; that is unfrozen copy,
  not an unenforced gate.

  **The gate's output is 14 findings, all `own-voice-extinguished`, all real —
  no lint bug, no allowlist gap. They are held in `KNOWN_FINDINGS` as a defect
  register asserted by equality, so the suite fails both when new copy trips the
  rule and when one of the fourteen is resolved without the register being
  updated. Neither is a copy fix and both are founder calls — see F4 and the
  contract note below.***
- [x] **F6 — Trust surfaces.** Spec: A7. Needs: F1. About/Methodology, "How
  fresh?", 3-card onboarding + logged disclaimer, OG/share cards, education
  pack. **Done when:** share card renders with observation timestamp baked in.
  *2026-09-22 — audited: three of the five surfaces exist, the one the done-when
  names does not. Built: `ui/pages/about.tsx` (Methodology, and the
  `#data-freshness` anchor the freshness chip's "[?]" links to),
  `ui/pages/credits.tsx` over the shared credits registry, and the 3-card
  onboarding (`ui/onboarding.tsx` + `ui/logic/onboarding.ts`, whose acceptance
  the CI-7 suite seeds through storage). Missing: **the share card** — there is
  no `og:image`, no `twitter:card`, and nothing that bakes an observation
  timestamp into an image, so a shared link cannot carry the one fact that keeps
  it honest once it outlives the data. The education pack is also outstanding.
  Tick only on the done-when: a rendered card with the timestamp in it.*
  *2026-09-23 — **ticked on the done-when.** Share card built in `ui/share/`:
  `share-card.ts` decides every word and stamp (observation time baked into the
  1200×630 SVG), `share-image.ts` rasterizes it with the browser's own pipeline (no
  dependency, CI-12 entry 36 632 B of 85 KiB), `share-meta.ts`/`document-meta.ts` set
  `og:*`/`twitter:*` on the event page, `index.html` carries `og:begin`/`og:end`
  defaults. CI-7 scenario 8 clicks Share and asserts the platform sheet receives a
  1200×630 PNG. Still open, not in the done-when: the education pack; an `og:image`
  raster endpoint (edge function + resvg-wasm) and edge meta injection (08 §5.1.6) so
  crawlers see the card; copy keys `shareCard.share`/`observedAt`/`madeAt` sit in the
  new `PENDING_FOUNDER_REVIEW` register.*
- [x] **F7 — A11y pass.** Spec: A7. Needs: F1–F6. 200% reflow, 44 px targets,
  16 px floor, list view reachable without the map. **Done when:** the named
  checks are CI or a documented manual protocol.
  *2026-09-22: done on the done-when, which asks for CI **or** a documented
  manual protocol, and both halves now exist. Gate **CI-18** (`web/e2e/a11y.e2e.ts`)
  sweeps four viewport legs — 320 CSS px (WCAG 1.4.10), the 360×640 budget Android
  of review 06 §5.4, that same phone at a 200 % root font (WCAG 1.4.4), and a
  1280×800 two-column desktop — over eleven surfaces each: six route surfaces plus
  the freshness line, the location status line, the degradation banner, first-launch
  onboarding, and the no-WebGL browser CI-7 already proves the product serves. It
  asserts four named floors (`reflow`, `target-size`, `text-floor`, `clipping`) in
  one expectation with four keys rather than four assertions, because four would
  stop at the first floor that gave way and cost three runs to fix. Targets are
  checked as a box **and** as an `elementFromPoint` hit test at the centre, so a
  control that is large but covered still fails; the only exemptions are
  `[aria-modal="true"]` and `.side-panel.open`. The list-without-the-map check is
  CI-7 plus CI-18's keyboard leg, which reaches the first list row by Tab alone.
  The three legs a headless browser cannot assert honestly are a written protocol
  in `docs/GATES.md` §1.2 — M-1 Android OS font scale (Chrome exposes no
  OS-font-scale emulation, and faking it would be a green check standing in for an
  untested claim), M-2 assistive technology, M-3 full keyboard order.*
  *Falsified before being believed: with `TARGET_FLOOR_PX` temporarily at 400 all
  four legs went red with 69 findings on the wide leg and **zero** `maplibre`
  entries — which is what proves the sweep reads the app's own chrome and not the
  map canvas.*
  *The one structural code change was `.shell { min-height: 100vh }` in
  `web/src/styles.css`, and it turned CI-7 red: a taller pane makes MapLibre's
  resize tracking fire `moveend`, which publishes the default camera's frame, which
  scopes the list, which drops the two cross-border fixtures. Fixed by clamping the
  growth rule to the narrow layout. **That regression exposed a real coupling, now
  registered in `docs/GATES.md` rather than patched: CI-7 derives its expected rows
  from the age window alone while the product scopes the list to the map's frame
  once one exists.** Teaching CI-7 viewport scoping, or declaring it valid only
  while the map publishes no frame, is a founder call on CI-7's model.*
  *Why the open F6 dependency defers none of these floors: F6's remaining pieces are
  `og:image`/`twitter:card` metadata, which no reader can focus or tap, and the
  education pack, which is a document route. The route list is now data
  (`web/src/ui/logic/routes.ts`), and `app.tsx`, `logic/layout.ts` and CI-18 all
  resolve it through a `Record<RouteId, …>`, so that route cannot reach the build
  without naming its component, its map/panel surface **and** the selector CI-18
  waits for. The gate therefore already covers the surface F6 has not written —
  verified by adding a throwaway `education` row, which failed the typecheck in
  exactly those three places. Two findings stay open: `web/src/ui/status/status.css`
  hardcodes light-only hex while the shell is tokenised, and a skip-to-list link
  would need new bg+en copy, which the frozen GLOSSARY makes a founder decision.*
  *2026-10-13 — `web/src/ui/status/status.css` is tokenised: the banner and the
  fresh/aging/stale chips read the shell tokens in `web/src/styles.css`, so dark mode
  (both `prefers-color-scheme` and `[data-theme='dark']`) now covers them. Mapping:
  banner and aging chip → `--color-banner-text/-bg/-border`, fresh chip →
  `--color-badge-text/-bg`, stale chip → new pair `--color-badge-stale-bg/-text`
  (light `#dfe3e6`/`#43494e`, unchanged; dark `#3a4046`/`#dde1e5`), neutral gray, so
  CI-14's register is unchanged. The shell's own `.fw-chip--stale` rule now reads the
  same pair (it had painted stale amber). Light banner/fresh/aging shift to the shell
  values (e.g. banner bg `#faf0d1` → `#fdf3d7`). WCAG contrast (light / dark): banner
  and aging 8.69 / 9.93, fresh 7.51 / 7.77, stale 7.07 / 7.98, guarded by
  `web/src/ui/status/status-contrast.test.ts` (no literals in status.css, dark blocks
  agree, every read token overridden in dark, every pair ≥ 4.5:1 in both themes) over
  a new `contrastRatio` in `web/src/core/color/color.ts`. Open: the skip-to-list copy.*
- [~] **F8 — Budgets + Lighthouse + fire-owns-red.** Spec: IP WP4 DoD. Needs:
  F1–F7. CI-12 real budgets, map-ready ≤6 s 4G / ≤15 s 3G, CI-14. **Done when:**
  all three green in CI.
  *2026-09-25 — timing half built: `pnpm run test:timing` (vitest project `timing`, `web/e2e/map-ready.timing.ts`) measures `fw:map-ready` (first MapLibre idle after a non-empty snapshot reached the fire source; `map-controller.ts`) under CDP throttling — DevTools Fast 4G / Fast 3G, 412×823 @1.75 DPR, CPU throttle calibrated per run to 4× an idle fast host — median of 5 runs vs 6 s / 15 s; all numbers are data in `web/e2e/timing/map-ready-budget.ts`; basemap is a local stand-in (24 KiB raster tiles) until G1. The gate found two product defects, both fixed: (1) the production build never shipped MapLibre's worker (404 → map never ready) — fixed with `?worker&url` + `setWorkerUrl` on the lazy map chunk, and CI-12 now charges emitted workers to the chunk that names them; (2) `fire-dot` / `selected-ring` nested a zoom interpolate inside `*`, which MapLibre rejects, so fire dots never drew — restructured with the zoom interpolate top-level (same radius at every zoom), guarded by `web/src/map/layer-registry.style-spec.test.ts` (style-spec validator over every registry layer). `fw:map-ready` now coincides with painted dots (screenshot check). Timing: Fast 4G median 3129 ms / 6000, Fast 3G median 11698 ms / 15000, both pass (load ≈ 6). CI-12 bytes now over: map 363.46 KiB / 290, critical path 403.81 KiB / 350 (the worker carries a second copy of MapLibre's shared module), recorded in `KNOWN_OVER_BUDGET` pending a founder decision. Not ticked: the byte overage decision, `test:timing` not yet a CI step, stand-in basemap until G1.*
  *2026-09-25 (wave C) — the timing gate proves the paint: with the opt-in `__fireWatchE2eMapReadyProbe`, `fw:map-ready` carries a probe (`web/src/map/map-ready-probe.ts`, same-frame `queryRenderedFeatures` on `fire-dot`) and `map-ready.timing.ts` fails any run where an in-view event was not rendered. Mutation check: a `fire-dot` filter matching nothing turns both budgets red ("rendered 0 of 6 in-view events"); reverted. Passes at load ≈ 9; fails at load ≈ 150 (calibration does not cover a saturated host). Still unticked: byte overage decision, `test:timing` not a CI step, stand-in basemap until G1.*
  *2026-10-10 — `test:timing` is a CI step: the `timing` job of `ci.yml` (own runner after `verify`, so no other job shares its CPU; the same pinned headless shell and cache key as `e2e` but no fallback to the runner's Chrome, since another build is another device; no retries, no `continue-on-error`; prints `nproc`/CPU model/load first). Hosted runners need no further guard by design: calibration throttles a slower host less, a host slower than the reference device is skipped, and too few representative runs fail as inconclusive — never a false pass. Two fixes on the way: the script built only `@fire-watch/web`, so a fresh checkout could not resolve `@fire-watch/contracts` (now `@fire-watch/web...`, as e2e/budgets since 08f3161; proven from a deleted contracts `dist`), and the default reporter dropped the per-run table on a pass (now `--reporter=verbose`). Local, load ≈ 40–60: Fast 4G median 4415 ms / 6000 (one run 6875), Fast 3G median 12340 ms / 15000. Not yet observed on a hosted runner — the first CI run is the evidence; making the job a required check is a branch-protection setting. Still unticked: byte overage decision, stand-in basemap until G1.*
  *2026-10-10 — CI-12 byte overage closed at the source. Cause: MapLibre 6 ships three ESM files whose page and worker entries both import `maplibre-gl-shared.mjs`, but the `?worker&url` import rebundled the worker with its own copy of the shared module, and the page-side map chunk inlined a second copy. MapLibre was shipped twice (worker 126.8 KiB gz against MapLibre's own 5.7). Fix: `maplibreSharedModule()` in `web/vite.config.ts` emits MapLibre's shared and worker files verbatim (hashed). The map chunk imports the shared file as an external module, and `modulePreload.resolveDependencies` lists it beside the map chunk so it downloads in parallel. The CI-12 gate now charges externally imported modules to the importing chunk, once, and does not treat Vite's `__vite__mapDeps` preload list as a name (unit-tested). The e2e origin now sends a content ETag and 304s static files, so the worker re-fetching the shared module costs one RTT, as with any validating host. KiB gz before → after: map 243.1 → 136.2, worker 126.8 → 5.7, shared (new) 131.0, index 36.4 → 36.4, others unchanged. Budgets: map 369.8 → 272.9 KiB / 290, critical path 439.6 → 342.6 KiB / 350, entry 69.7 KiB, CSS 3.3 KiB. `KNOWN_OVER_BUDGET` is empty. Timing medians (same host, load ≈ 40–60): Fast 4G 3235–3266 → 3257–3338 ms (one noisy run 4509) / 6000, Fast 3G 12405–12453 → 12740–12968 ms / 15000 (final run at load ≈ 11: 3257 / 12740). The harness adds ≈ 400 ms on Fast 3G because it serves uncompressed bodies (the verbatim shared module is ≈ 68 KB larger raw than the tree-shaken copy) and does not throttle the dedicated worker's own fetches, so the old 470 KB worker cost nothing there. In real gzip terms, the map path is ≈ 97 KiB lighter. Production hosting must serve `.mjs` as JavaScript and send validators or immutable caching for `/assets/*`. Still unticked: stand-in basemap until G1, first hosted-runner timing evidence.*
  *2026-10-30 — CI-12 critical path back under 350 KiB without raising the budget, `KNOWN_OVER_BUDGET` empty (thresholds-ops F8, `b4d4081`). Left: real-basemap timing on the G1 tile host.*

- [x] **F9 — Real data on the map (keyless FIRMS + local live stack).** Spec:
  2026-09-28 competitor review (ISKRA, iskra.watch). Needs: C1, E1. A keyless
  FIRMS adapter (NRT regional Europe CSVs, no MAP_KEY) behind the existing
  `FirmsClient` port, a one-command local live stack (PostGIS + worker + API +
  web against the real read path), fixtures stay the default for tests.
  **Done when:** a fresh checkout shows real FIRMS events on the map with one
  command, and CI-7 still runs on fixtures.
  *2026-09-28 — done. `server/src/adapters/firms/firms-keyless-client.ts` reads the public `data/active_fire/*/csv/*_Europe_24h.csv` files (SNPP, NOAA-20, NOAA-21, MODIS) behind the same port: bbox clip, `day_range` anchored on the UTC day (the "24h" file spans ~48 h), VIIRS `low/nominal/high` → `l/n/h` (the strict parser would have rejected every row), no backfill, no availability check, ETag compared locally (the server ignores conditional GET). `FIRE_WATCH_FIRMS_MODE=area|keyless`, default keyless when no `FIRMS_MAP_KEY`. `pnpm dev:live` (`server/src/app/dev-live-cli.ts`) starts PostGIS `fire-watch-dev-pg` on colima `fwtest` (:55433), applies migrations, runs worker + API + Vite with `VITE_FIRE_WATCH_DATA=live` (`withDataSource` in `web/src/core/config.ts`); fixtures remain the default. Evidence: first cycle stored 510 detections → 171 events on the live snapshot, freshness ok. New read route `GET /api/v1/events/:publicId/detections` (`event-detections-route.ts`, `pg-event-detections-reader.ts`: live runs only, newest 1000, `truncated`, merged ids 200 + `merged_into`, ETag `"d1-<seq>"`, 120/min/IP) gives the live event page per-detection FRP; integration 286/286. Founder decision: keyless in production or dev-only (DATA-SOURCES §A1.2).*
- [x] **F10 — Rich event detail.** Spec: GLOSSARY; 2026-09-28 competitor
  review. Needs: F3. FRP sparkline over time, contributing sensors with pixel
  size, honest ages, distance/bearing from the viewer (only on consent), copyable
  coordinates, navigation links. **Done when:** the event panel shows all of
  these from snapshot/detections data, unit-tested, catalogs pass CI-11.
  *2026-09-28 — built, unticked (40 `eventDetail.*` keys pending founder copy review). `web/src/ui/event/` (`event-details.tsx`, `sensors.ts`, `sparkline.ts`, `detection-detail.ts`, `where.ts`, `location-permission.ts`, …) + `core/geo/bearing.ts`: copy-link, honest ages, "last seen by" only when the detections reach the snapshot's `lastObservedAt`, per-pass FRP (latest/highest, zero-based sparkline, never a drawn zero), sensor pixel table over all `SOURCE_IDS`, distance/bearing only after consent, OSM area link. No Google/Waze routing — GLOSSARY §5.2 "No routing, ever". Detections fixtures carry optional `frp_mw`.*
  *2026-10-30 — ticked: the 40 `eventDetail.*` keys cleared from the register (copy C-REG, C-TERM).*
- [x] **F11 — Layers panel + context overlays.** Spec: ADR-001 A1.2–A1.4;
  2026-09-28 competitor review. Needs: G4. Accessible layer panel; EFFIS FWI and
  burnt areas through the G4 proxy with legend and data date; imagery as a
  basemap choice. **Done when:** overlays render through the proxy, credits
  follow the active layers (CI-13), CI-14 findings recorded, CI-18 green.
  Later: wind (ECMWF), satellite passes, lightning (MTG LI), cloud per pass.
  *2026-09-28 — panel + EFFIS built, unticked (17 `layers.*` keys pending copy review). `web/src/ui/layers-panel.tsx`, `ui/layers.ts` (URL seam `parseOverlayParam`/`formatOverlayParam`), `map/effis-overlays.ts`, shared `map/layer-host.ts`. FWI raster (opacity 0.55, "For DD/MM", "not today") and burnt areas (violet) via `/overlays/effis/*` only; server layers moved to `effis_layers_v2` — the v1 names could never have been served. CI-14: two recorded findings (FWI legend swatches repeat EFFIS's palette). CI-13: new `effis-on` dimension. Open: GLOSSARY §7 FWI classes ≠ EFFIS's six-class legend; imagery moved from the controls row into the panel (placement is a founder call).*
  *2026-10-30 — ticked: keys cleared; the FWI legend relays EFFIS's six classes credited to EFFIS (copy C-FWI, GLOSSARY amendment); imagery stays in the panel (copy C-F11).*
- [x] **F12 — Filters, search, URL state.** Spec: ADR-005; 2026-09-28 competitor
  review. Needs: F3. Period presets, sensor filter with counts, oblast filter,
  settlement and coordinate search (licence-clean gazetteer), filters in the
  hash without breaking permalinks. **Done when:** round-trip tests pass and
  the gazetteer and oblast assets fit CI-12.
  *2026-09-28 — built, unticked (27 keys pending copy review; `ON_DEMAND_DATA` CI-12 rule needs ratifying). Presets 1/3/6/12/24/48 h + all (no 7d: the snapshot carries 48 h). Source families (`core/filter/source-families.ts`, typed over `SourceId`), oblast filter (Natural Earth admin-1, 8 KiB gz), settlement + decimal/DMS search (GeoNames CC BY 4.0, 6,058 places, 65 KiB gz, lazy; `pnpm run geodata`), `#map=…&t=&src=&r=` with old `#map=` permalinks intact. Gap: snapshot/stream carry no `source_ids`, so every event counts as "unreported" and the source filter fails open until `pg-snapshot-reader` joins `event_detections`.*
  *2026-09-30 — gap closed: every snapshot/stream event carries `source_ids: string[] | null` (from `fire_events.source_mix`, same MVCC read and `seq`; a pipeline integration test pins it equal to the live-run `event_detections` join); additive on schema_version 2 (ADR-003 A1.3 rule); web `familiesOf` keeps unknown ids, no ids → "unreported" (fail-open). URL state now survives in-app navigation (`ui/url-state.ts` `repairAppFragment`; overlays in `ov=`). e2e `web/e2e/map-roadmap.e2e.ts` covers filters + reload, place search, FWI toggle + credit, and the new-signals counter/title badge.*
  *2026-10-30 — the 27 keys are cleared (copy C-F12). Still open: ratifying the `ON_DEMAND_DATA` CI-12 rule (thresholds/ops record).*
  *2026-10-30 — ticked: `ON_DEMAND_DATA` ratified as built (thresholds-ops F12-ODD).*
- [x] **F13 — New-signals cue.** Spec: GLOSSARY; 2026-09-28 competitor review.
  Needs: F1. Counter of new/updated events since last look, "show" and "mark
  all seen", opt-in sound, title badge while hidden; never-send clean.
  **Done when:** pure diff/persistence logic and the component are unit-tested.
  *2026-09-28 — built, unticked (8 `newSignals.*` keys pending copy review; "seen" semantics need confirming — hiding the page marks everything seen). `core/store/new-signals.ts`, `ui/new-signals{.ts,-counter.tsx}`, `adapters/{page-visibility,audio-cue}.ts`; storage `fw:new-signals` (7 d / 500 cap), title badge while hidden, opt-in chime from Settings. CI-7 caught a real defect: in the header the counter's first appearance grew the header, shrank the map frame and re-scoped the in-view list — on map routes it now sits at the top of the side panel.*

  *2026-10-30 — ticked: keys cleared; "seen" keeps the built semantics (copy C-F13).*
- [x] **F14 — Wind context layer.** Spec: DATA-SOURCES §D2; 2026-09-28
  competitor review. Needs: C4, F11. ECMWF Open Data 10u/10v decoded server-side,
  a coarse wind grid over the polling box through a cacheable route, arrows by
  speed class in the layers panel with legend, honest run/valid time and ECMWF
  credits while on. **Done when:** decoder tested on real bytes, route and layer
  tested, CI-13/14 recorded, CI-7 e2e green.
  *2026-09-30 — built, unticked (5 `layers.wind*` keys pending copy review). Pure GRIB2 + CCSDS/AEC decoder (`server/src/core/weather/{grib2,aec}.ts`, no eccodes), `wind-overlay.ts` (0.5° grid, 23×15), `GET /overlays/wind/latest.json` (ETag `"w1-…"`, 503 when absent or >6 h old). Web `core/wind.ts`, `map/wind-layer.ts` (arrows downwind, teal→violet ramp, no fire hues), fixture from the real 2026-09-30 00z run, e2e `wind-layer.e2e.ts`, CI-13 `wind-on`. Founder: speed ramp, credit placement (ECMWF terms say "prominently" — arrows stay when the panel is closed), note copy.*
  *2026-10-30 — ticked: keys cleared (copy C-F14), speed ramp ratified (thresholds-ops F14).*
- [~] **F15 — Satellite passes.** Spec: DATA-SOURCES §F15; 2026-09-28 competitor
  review. Needs: F11. Last/next look per platform over the selected event or map
  centre, from CelesTrak elements + SGP4 server-side; predicted and honestly
  labelled; lifecycle's `pass_table_v0` untouched. **Done when:** SGP4 checked
  against a reference, route + panel tested, satellite.js off the web bundle.
  *2026-09-30 — built, unticked (16 `passes.*` keys pending copy review). Server `core/passes/*` (OMM parse, SGP4 via satellite.js, 0.5° cells), CelesTrak refresh every 12 h with provenance and a halt latch, `/api/v1/passes/{cell}`; web `core/passes.ts`, `ui/passes.ts`, `ui/satellite-passes.tsx` (Layers panel, nothing fetched while closed), e2e `satellite-passes.e2e.ts`. Founder: 72 h stale threshold, 0.5° privacy, out-of-swath passes hidden, CelesTrak terms (paraphrased, no ToU page found). Gaps: no swaths drawn, no FeedStatus row for elements, fixture window ends 2026-10-01T13:10Z.*
  *2026-10-01 — gaps closed, still unticked (5 `layers.swaths*` keys pending). Swath product `GET /overlays/passes/swaths.json` (track + swath edges, −6 h…+12 h, content-addressed ETag), `celestrak:elements` FeedStatus row, stored-copy problems logged once per change; web `core/pass-swaths.ts`, `map/pass-swaths-layer.ts` (blue next / violet recent, below fire), `ov=swaths`. Fixture stays real SGP4 output for one moment; e2e pins page + origin clocks to `computed_for` (`initialClockOffsetMs`), so nothing is time-bombed. Founder: duplicated CelesTrak credit, corner credit vs `required: false`.*
  *2026-10-30 — keys cleared (copy C-REG), 72 h TLE and 0.5° cells ratified (thresholds-ops F15). Left: CelesTrak commercial-use terms (lawyer, data-policy).*
- [~] **F16 — Static hot-source / solar mask.** Spec: IP WP2 (A6 "static
  hot-source mask + solar seed"); scoring §3.4; 2026-09-28 competitor review.
  Needs: C-track scoring. Versioned OSM-derived mask of solar parks and industrial
  heat sources; scoring invalidation per spec; reader-facing caveat and a map
  layer; nothing hidden. **Done when:** mask reproducible, lookup property-tested,
  licence written up, caveat + layer tested.
  *2026-09-30 — built, unticked (4 keys pending copy review). `pnpm run geodata:static-sources` → `web/src/assets/geodata/static-sources.json` (6,366 sources, 87 KiB gz, on demand; DS-5, `docs/licenses/openstreetmap-static-sources.md`), `packages/contracts/src/static-sources.ts` (grid index), `server/src/core/static-sources/static-source-policy.ts` (`static_source_policy_v1`: event score 0 only when every detection sits in a polygon or within 500 m of a point source; stays on the map), web caveat within 1 km + slate layer. Founder: hard override vs annotate-only (esp. solar), distances, sticky invalidation without rescore, ODbL "derivative database" reading, refresh owner. Gaps: no pre-clustering tag / S10 quarantine, replay does not load the mask, no F16 e2e, no URL param for the layer.*
  *2026-10-01 — gaps closed, still unticked (2 more keys pending). `static_source_policy_v2`: pre-clustering `static_source` tag, S10 day-only repeat quarantine (3 / 2 days / 750 m), per-kind override|annotate switch (all override today); migration 021 stores verdict + mask/policy versions per event, reason renamed `static_source`; worker sweep rescores rows whose versions differ (not sticky); replay loads a pinned inline mask, S4 + S10 unblocked; per-detection caveat, `ov=static`, e2e `static-sources.e2e.ts`. Founder: override vs annotate per kind, quarantine thresholds, non-sticky invalidation. Gaps: no mask hot reload, S3 blocked (no land-cover mask), live event pages fall back to the centre caveat (no detections route).*
  *2026-10-02 — wave 4, still unticked. Mask hot reload: the worker checks size/mtime every identity cycle, confirms by sha256, rejects half-written files and new bytes under an old `version`, logs `static_source_mask_reloaded`/`_reload_rejected`. Snapshot + stream carry an additive `static_source_verdict` (`annotated`/`clear`/null, schema_version stays 2, ADR-003 note); migration 023 adds it to 004's seq trigger so a verdict flip moves the ETag. Live event pages already read the per-event detections route (comments corrected; counts over the 1000 newest when truncated). Founder: should the event caveat follow the server's `annotated` verdict when the bundled mask finds nothing (needs a kind-neutral string), "known industrial source" label. Gaps: the event caveat still ignores the verdict, S3 blocked.*
  *2026-10-10 — the event caveat follows the server verdict, still unticked (1 more key pending). Pure `eventStaticSourceCaveat(verdict, bundled)` in `web/src/ui/static-sources.ts` (rule: the verdict can only add, never hide what the reader already sees): a bundled-mask hit keeps its kind-specific sentence (per detection or centre) whatever the verdict; no bundled hit + `annotated` → new kind-neutral `eventDetail.staticSourceServer` ("Near a known heat source, according to our server check …"; also shown while the bundle loads or after it fails); no hit + `clear`/absent → nothing, as before. Unit table verdict × lookup, component tests in both locales, e2e `static-sources.e2e.ts` marks `fw-2026-x4k6m` (no bundled source within 5 km) `annotated` on an in-memory fixture copy. Founder: the new key's copy, and whether naming a "server check" to readers is wanted. Gaps: S3 blocked.*
  *2026-10-30 — `static_source_policy_v3`: solar parks are annotated, not overridden; the event caveat follows the server verdict (data-policy F16-1..7, `b3a0e5f`). Left: S3; each mask refresh needs owner sign-off (F16-6).*
- [x] **F17 — Cloud cover per pass.** Spec: DATA-SOURCES §D2 (F17 paragraph);
  2026-09-28 competitor review. Needs: F14, F15. ECMWF `tcc` forecast at each
  pass's culmination, labelled a forecast, with a "fires under cloud may be missed"
  caveat. **Done when:** decode tested on real-shaped bytes, passes panel tested,
  CI-13/14 recorded, CI-7 e2e green.
  *2026-10-01 — built, unticked (5 `passes.cloud*` keys pending). `config/cloud-cover.ts` (`cloud_cover_v1`: linear in time between steps ≤6 h apart, never extrapolated), `weather/cloud-cover.ts` (`runWeatherJob`), additive `cloud_forecast_pct` + document `cloud` block (passes schema stays 1, ADR-003 A1.3); web `core/pass-cloud.ts`, `ui/pass-cloud.tsx` (neutral chip, ECMWF credit), e2e `pass-cloud.e2e.ts`. No raster cloud layer (deliberate). Also: wind layer refetches after its step's `valid_at` (`planStepRevalidation`, 30 min retry). Founder: 25/75 % okta thresholds, copy, credit prominence.*
  *2026-10-30 — ticked: keys cleared, okta 25/75 ratified (thresholds-ops F17).*
- [~] **F18 — Lightning layer.** Spec: DATA-SOURCES §F18; 2026-09-28 competitor
  review. EUMETSAT MTG LI LFL (Data Store `EO:EUM:DAT:0691`, CC BY 4.0) behind a
  credential-gated client; flashes of the last 6 h by age, never red/orange,
  EUMETSAT credit while on. **Done when:** a real LFL product fetched and decoded,
  route + layer tested, CI-13/14 recorded, CI-7 e2e green.
  *2026-10-01 — built, unticked; done-when NOT met (no EUMETSAT account — decoder proven only on a synthetic granule built from the format spec). Sandboxed h5wasm decoder `adapters/sandbox/mtg-li-flash-decoder.ts`, `adapters/lightning/eumetsat-datastore-client.ts` (on only with both `EUMETSAT_CONSUMER_KEY`/`_SECRET`), `core/lightning/*` (6 h merge in the payload store, no migration), `GET /overlays/lightning/recent.json` (503 when >45 min stale); web yellow/white/blue by age, `ov=lightning`, e2e `lightning-layer.e2e.ts`. Founder: create the account + accept the Data Policy, corner credit, 6 keys. Gaps: no lightning FeedStatus row, `flash_filter_confidence` unused, no "lightning before first detection" context.*
  *2026-10-02 — wave 4 gaps closed, still unticked (done-when needs a real product). `eumetsat:lightning` FeedStatus row (10 min cadence, warn 45 min, critical 3 h, never pages; `disabled` without credentials, /status "Not enabled on this deployment"). `lightning_filter_v1`: keep a flash when `flash_filter_confidence` (decoded as `falseLikelihood`, inverted scale) ≤ 0.5, keep unrated flashes, count rejects per product; document v2 keyed by product id (`lfl/<day>/<product id>.json`, later publication supersedes, 9 h retention, 6 h served). Event context `lightning_context_v1` (10 km / 3 h before first detection): migration 022, worker pass after each refresh, `complete` only when merged products cover the whole window, route answers complete/pending/no_data, web note never turns "no data" into "no lightning" and never claims a cause. Founder: 0.5 threshold, 10 km / 3 h, 3 new keys + /status copy, EUMETSAT credit on the event note. Gaps: no archive backfill, centroid fixed at compute time, all data still synthetic.*
  *2026-10-02 — map e2e (F14–F18): the e2e harness can load a local stand-in basemap and inspect the live MapLibre style (`web/src/map/map-inspection.ts`, inert unless the test flag is set); each overlay is asserted present below the fire layers when on, absent when off, with its exact corner credit (EUMETSAT, CelesTrak, EFFIS burnt areas, OSM). Founder: wind/ECMWF and EFFIS FWI have no corner credit (panel + /credits only), OSM corner has no ODbL link. t2-failover flake fixed (one-pass read).*
  *2026-10-10 — the two context gaps closed, still unticked (done-when needs a real product). Drift recompute: migration 024 records the centroid each row counted around; the worker recomputes when the event moves > 1 km or its first detection moves > 60 s (`LIGHTNING_CONTEXT_DRIFT`, pure `recomputeReason`), and the upsert never lets `unavailable` replace a `complete` row for the same params, centroid and first detection. Archive backfill `lightning-backfill-cli.ts` (`core/lightning/lightning-context-backfill.ts`): events older than the 9-h document without a holding `complete` row; Data Store search → latest product per window → reuse records / download → sandboxed decode → `complete` only on full coverage, partial windows reported with their holes and written as nothing; `--max-events`/`--max-products`, idempotent, refuses without EUMETSAT credentials (exit 2), exit 3 while incomplete. Fakes only. Founder: 1 km / 60 s, backfill defaults 50 / 200, backfill records share the live state dir unpruned.*

## Track G — WP5 self-hosted tiles & style (Dec 2026–Feb 2027; off the beta path per A5)

- [~] **G1 — Protomaps build → exploded z/x/y tree on R2.** Spec: ADR-001 A1.1.
  Max z14 Europe/Balkans. **Done when:** app renders from R2 tiles only.
  *2026-10-10 — real extract cut and exploded locally, unticked (done-when needs R2; no bucket, host or credentials). Protomaps build `20261010` (basemap v4.15.2, OSM 2026-10-10T04:00Z), `pmtiles` 1.31.2, reduced tiers `europe` z0–6 + `bg-border` 22.3,40.4,28.7,44.3 z0–14 (~315 MB extracts): 94,802 tiles, 330,139,563 B gzip in the ignored `./tiles/`, per-zoom counts equal to the plan. Fixed: the label scan read `name` beside `name:bg`, demanding glyphs for names `coalesce` never draws (560 → 416 codepoints). Open: tile host/bucket, upload, full tiers (Europe z0–8 + Balkans z0–14).*
- [x] **G2 — Glyphs incl. Greek + Latin-Extended.** Spec: ADR-001 A1.1 as amended
  by A17. **Done when:** border-area Greek labels render (no tofu) in a visual
  check.
  *2026-10-10 — done-when met locally (no deployed host). Noto Sans v2.015 Regular/Bold/Italic, `build_pbf_glyphs` 1.5.1 (`-c` combinations, 256 ranges per fontstack); `verify-glyphs` 0 errors on the A17 floor + Greek + Latin-Extended, with per-script severity: scripts outside the fontstack (Arabic, Armenian, Georgian, Tifinagh, Han, Hangul — 240 codepoints) are warnings, errors under `--strict`. Visual check in light and dark at S1 z9–z14 and Thessaloniki z10: Greek with tonos and ς (Νέο Πετρίτσι, Ηράκλεια, Άγιος Βασίλειος, Ξηροπόταμος), Cyrillic, Romanian ș ț, bold and italic all render, every glyph request 200. Founder: `name:bg` first shows Bulgarian exonyms on the Greek side (Сяр, Драма, Солун); fonts for the warned scripts.*
- [~] **G3 — Custom outdoor style light/dark + Terrarium hillshade.** Spec:
  ADR-001. Needs: G1.
  *2026-09-24 — G1–G3 tooling built, uncommitted, none ticked. `infra/tiles/`: pure tile
  plan (bbox/zoom → tile list and count, R2 key layout; Europe z0–8 + Balkans z0–14 ≈ 532k
  tiles), a PMTiles v3 reader and explode step, glyph plan (A17 floor + Greek 0370–03FF,
  Latin Extended-A/B) with a byte-level no-tofu verifier, `cli.ts`, `build.sh` (dry run
  unless `--apply`), README with the S1 border visual check; 31 tests. Web:
  `map/outdoor-palette.ts`, `map/outdoor-style.ts` (Protomaps v4 layers, `name:bg` →
  `name`, Noto Sans, Terrarium hillshade only when `demTilesUrl` is set);
  `resolveBasemapStyle` falls back to the current basemap when `outdoorBasemap` is unset, so
  nothing changes today; CI-14 now walks both outdoor styles. Needs: G1 a real extract +
  upload (bucket, host, key); G2 the Noto TTFs, `build_pbf_glyphs`, the visual check; G3 a
  DEM mirror, the config URLs, and `credits.ts` keyed on the active style (it still credits
  OpenFreeMap). Open: fonts, tile host, tier bboxes/zooms, palette, label fields,
  Protomaps/OSM/DEM attribution wording.*
  *2026-10-10 — local serving, light/dark render, unticked (no DEM mirror, no host; the corner credit is not style-aware). `FIRE_WATCH_LOCAL_TILES_DIR` mounts a `build.sh` output under `/__local-tiles` in vite dev/preview (`infra/tiles/dev-serve.ts`, gzip tiles, 204 outside the extract, glyph path confined); `readLocalTiles` accepts only a plain path on a loopback origin, so unset — every CI and production build — nothing changes. First real render found river LineStrings in `water` closed into blue wedges by the fill layer; every outdoor fill now filters to polygons (test). Screenshots of 8 views × 2 themes, only the dev server contacted. CI-13/CI-14 green. Founder: palette, label density (Sofia z12 is dense with ж.к./кв.), `MAP_CORNER_LINE` still credits OpenMapTiles and Tilezen terrain on the outdoor style while omitting Protomaps.*
  *2026-10-10 — DEM half built locally, unticked (DEM host and mirror location are founder decisions). `infra/tiles/dem-mirror.ts` + `cli.js dem-mirror`/`dem-verify`: Terrarium PNGs from the AWS Open Data `elevation-tiles-prod` bucket (URL + tilezen/joerd licence recorded in the manifest and README; the EU replica answered 403), the tier plan capped at z12 (≈ 28 m/px at 42° N, the ~30 m source resolution), dry run unless `--apply`, 8 req/s with 4 in flight, 429/5xx back-off, resumable, atomic sha256 manifest, every body checked to be a 256 px PNG, `--remote` prints the rclone upload under `dem/terrarium/`; 17 new unit tests. Real run with `tiers-local.json`: 6,402 tiles, 628.1 MB in 812 s, 0 failures, `dem-verify` clean. `FIRE_WATCH_LOCAL_DEM_DIR` (or `<tiles dir>/dem/terrarium`) is served under `/__local-tiles/dem/terrarium` (404 outside the mirror — a 204 becomes a 1 px DEM tile that MapLibre's border backfill throws on) and sets `demTilesUrl`, loopback only; the terrain credit follows via `layer:terrain` and the corner showed it at every view. Screenshots of 7 views × 2 themes, hillshade drawn, only the dev server contacted. Findings: the `outdoor-dem` source has no `bounds`, so views past the mirror log 404s (4 at Balkans z6); DEM credit wording (`terrarium-etopo1` unverified and unlike the source text, `terrarium-usgs` a fragment, "Mapzen" required for the hosted tiles, ETOPO1's NCEI citation, corner vs `terrarium-short`) left as founder copy decisions.*
  *2026-10-13 — `outdoor-dem` bounds, unticked (still no DEM host). The `raster-dem` source now declares `bounds` when `OutdoorBasemapConfig.demBounds` (`[west, south, east, north]`, optional) is set beside `demTilesUrl`; absent or `null`, the style is byte-identical to before. The extent is never chosen in the client: `infra/tiles/dem-mirror.ts` `demBounds(tiers)` is the box around the tiers the mirror's manifest records (what `dem-mirror` fetched); `dem-mirror` prints it and `dem-verify` prints the value to put in the config. Locally, `dev-serve.ts` `localDemBounds` reads `<dem work>/dem/manifest.json` and `vite.config.ts` passes it as `VITE_FIRE_WATCH_LOCAL_DEM_BOUNDS` to `readLocalTiles`; a mirror without a manifest gets no bounds, a malformed manifest fails the dev server start. `outdoorConfigProblem` rejects an inverted or out-of-range box (fallback to the external style, as for any malformed config). Not a TileJSON `url:` source: the mirror writes none, and a TileJSON would be one more fetched document per style load for one field. For the 2026-10-10 local mirror (europe z0–6 + bg-border z0–12) the bounds are -25,34,45,72, which removes the 404s south of 34° N in the Balkans z6 view. Limit: `bounds` is one box for every zoom, so between the outer and the inner tier (z7–z12 outside bg-border, inside Europe) requests can still 404; removing those needs per-zoom extents MapLibre does not offer on one source. Unit tests in `outdoor-style.test.ts`, `config.test.ts`, `dem-mirror.test.ts`, `dev-serve.test.ts`.*
- [x] **G4 — EFFIS overlay proxy productionized.** Spec: ADR-001 A1.2 + A17
  content sanity. Needs: C4. **Done when:** a 200-with-error-image fixture does
  not poison the cache.

  *2026-09-23 — done-when met. `core/effis/content-sanity.ts` classifies with ten named
  rules (HTTP status, content type, error document body, PNG signature/structure/CRC,
  IHDR size vs the requested WMS size, fully transparent, uniform, near-blank — the last
  unarmed); reject and suspect never move `current`. `adapters/http/effis-overlay-route.ts`
  serves `/overlays/effis/:file` with Last-Modified = `available_at`, `max-age=600`, no
  ETag/304, and a sha256 check against the sidecar; registered in the API only when a
  state dir exists. `effis-overlay-route.test.ts` pushes 200+XML, 200+HTML, wrong-size and
  blank PNG fixtures through the real client, classifier, stores and route and the last
  good copy survives byte-identical. Open: `EXCEPTIONS=XML` config bump (an in-image error
  drawn at the requested size is undetectable), near-blank calibration, `stale-if-error`,
  the reject metric.*
  *2026-09-26 (wave F) — `effis-refresh.test.ts` timed out (10 s) at load avg 130–200:
  not a clock issue (it already runs on `VirtualClock`) but `toEqual` over 386 KB
  `Uint8Array` rasters, ~1.5 s per comparison at load; the blank-image test did two.
  Payload assertions now use a byte-exact loop helper (`expectSameBytes`); 3.6 s → 60 ms.*
- [~] **G5 — `credits.ts` + CI-13.** Spec: ADR-001 A1.4; A18 attribution table.
  **Done when:** removing a credit line fails CI.
  *2026-09-23 — CI-13 landed, deliberately unticked. The done-when is met for every
  surface that exists: dropping a credit from `/credits`, About, the map corner or the
  snapshot's `attribution` member fails `pnpm run test` naming the surface, context and
  credit id (see CI-13 in GATES.md for what is and is not enforced). It is not ticked
  because the gate's register is not empty and every entry is a founder decision, not a
  code fix — the credit wording is a licence condition and the corner line is frozen
  copy: (1) the corner line merges the Copernicus Sentinel and Service credits into one
  sentence, which drops the `copernicus-service` wording; (2) the corner carries no
  link to the OSM copyright page the `osm` credit names; (3) on the OpenFreeMap basemap
  the registry owes "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" (only
  "OpenFreeMap" optional) and the corner says "© OpenStreetMap contributors |
  © OpenMapTiles" — either the corner or the registry's form must change, or the
  external style's own attribution must be accepted as discharging it;
  (4) no alert footer exists until H6 supplies a renderer, so `lance-tactical-disclaimer`
  and `lance-as-is` are unmet there (D7's footer lint checks a disclaimer marker, not
  these strings). Also for the founder, outside the register: the corner's
  "Terrain: Tilezen/Mapzen" does not contain the registry's `terrarium-short`
  ("Terrain: Mapzen/Tilezen & sources"), which goes red the day the terrain layer
  (G3) becomes reachable.*
  *2026-09-25 — credits keyed on the drawn style: `web/src/core/basemap.ts` `activeBasemap` is the single basemap decision for both `resolveBasemapStyle` and `activeCreditConditions` (outdoor → `basemap:protomaps`, DEM → `layer:terrain`, imagery → `toggle:esri`). CI-13 web walks all 12 basemap × terrain × imagery combinations and checks credits against what the controller drew; server checks all 16 style subsets (register empty). New recorded finding `map-corner outdoor+terrain/* terrarium-short text`. No code gap left; the tick waits on founder copy decisions only (copernicus-service, OSM link, OpenFreeMap form, terrarium-short; corner credits undrawn OpenMapTiles/terrain on the outdoor style; optional Protomaps credit).*
- [~] **G6 — ArcGIS imagery toggle + metering + degrade.** Spec: ADR-001 A1.3 +
  A17. Needs: E4. **Done when:** simulated quota exhaustion hides the toggle via
  client-config.
  *2026-09-24 — built, uncommitted, not ticked. Client-config gained an optional `imagery`
  block (`tile_url_template`, `api_key`; old clients stay valid, the route rebuilds it field
  by field). Server: pure meter `core/imagery/imagery-meter.ts` + fs store under
  `$FIRE_WATCH_STATE_DIR/imagery/` (`kill-switch`, `override-YYYY-MM`, write-once
  `tripped-YYYY-MM`, `usage.json`), re-checked every 30 s in `health-wiring.ts`; env
  `FIRE_WATCH_ARCGIS_API_KEY`, `FIRE_WATCH_ARCGIS_IMAGERY_TILE_URL`,
  `FIRE_WATCH_ARCGIS_TILE_CEILING`. It trips at the ceiling and latches for the rest of the
  UTC-month period; a usage dip never re-enables it, only the next period's reading or an
  override does; it fails closed on no key, no ceiling, no current reading, a store error or
  the kill switch. Web: `core/imagery/*` refetches client-config on start, wake and
  reconnect; `map/imagery-layer.ts` (one raster layer under the lowest fire layer, Esri text
  from the credits registry); `ui/imagery-toggle.tsx`. The done-when (a simulated exhaustion
  via `usage.json` hides the toggle) is proven by unit, route, wiring and web tests, not in
  a fleet. Cannot turn on anywhere yet: the `mapControls.imagery` catalog key is missing (the
  toggle has no label and does not render), the ceiling is a founder decision (unarmed), and
  nothing writes `usage.json`. Also open: the tile endpoint URL, the period anchor, a staleness
  bound, paging a trip via J1, the Esri attribution mechanism, label placement, and moving
  the three env vars into `loadConfig`. CI-13's `toggle:esri` is now reachable, so
  `activeCreditConditions` needs updating.*
  *2026-09-24 (later) — follow-ups done: catalog key `mapControls.imagery` (pending founder
  review) labels the toggle; `activeCreditConditions` adds `toggle:esri` while imagery is on,
  and CI-13 checks the Esri credit on the map corner in each locale; the three ARCGIS env
  vars moved into `loadConfig`/`describeConfig` (key shown only as configured / not
  configured) and are listed in the README env table. Still blocks the tick: nothing writes
  `usage.json`, no tile endpoint or key, plus the founder decisions above.*
  *2026-10-30 — ceiling rule 50 % of the free tier, provisional 1,000,000 (thresholds-ops G6). Owner: confirm the billing period, set `FIRE_WATCH_ARCGIS_TILE_CEILING`.*

## Track H — WP6 alert stack (Jan–Feb 2027 engine; Mar–Apr 2027 channels + live shadow)

- [x] **H1 — Outbox + provenance + priority.** Spec: ADR-004 D1 as amended by
  A16. Needs: B4, D9.
  *2026-09-09: migration 003 lands the three A1.1 columns that 001 never carried —
  `trigger_type` (four values), `actor_id`, `budget_override` — plus a CHECK that an
  automatic row's trigger equals its `alert_type`, only `manual` being allowed to
  differ. `trigger_type` is a second column and not a widened `alert_type` because
  `alert_type` is the third field of the A1.11 unique key: folding `manual` into it
  would make an operator-continued escalation a different alert from the one it
  continues. A1.1's refusal rule is deliberately **not** a CHECK — a manual row is
  written `awaiting_approval` precisely so a second human can fill `approver_id` in
  later, and a CHECK would reject it at creation and leave nothing to approve; it lives
  in `isDeliverable()` instead. Port `core/ports/alert-outbox-store.ts`, pure builders
  `core/alerts/outbox.ts` (`outboxRowFor`, `digestOutboxRows`, `manualOutboxRow`,
  `isDeliverable`), adapter `adapters/db/pg-alert-outbox-store.ts` (one `unnest`
  statement, twenty parameters whatever the batch size, `ON CONFLICT … DO NOTHING` on
  the A1.11 key). The one-row-one-channel limit the key implies is written down in the
  port rather than resolved silently — it is H2's question. **Done when:** a redelivered
  decision inserts nothing and is reported as `alreadyDecided`; asserted in the unit
  suite and, against a real Postgres, in `pg-alert-outbox-store.integration.test.ts`
  (which also proves the runtime role may UPDATE but never DELETE).*
- [x] **H2 — Notification gateway (sole sender) + lint.** Spec: ADR-004 D2.
  Needs: H1.
  *2026-09-09: the `only-the-gateway-sends` rule was unsatisfiable as written — it
  exempted the whole of `app/`, so the very thing the "Done when" describes would have
  passed. The exemption is now one path, `server/src/app/alert-wiring.ts`: wiring a
  provider into the gateway is legitimate and wiring is all that is.
  `gateway/boundary.test.ts` seeds a direct send under `app/`, cruises that one file and
  asserts the failure names the rule — the gate is proven by a test, not by inspection.
  The gateway itself (`adapters/alerts/gateway/notification-gateway.ts`) decides nothing:
  it sequences claim → A1.9 liveness re-check → `dispatchVerdict` → render → never-send
  lint → channel → settle, and every branch is a pure function or a port. Ports added:
  `alert-channel`, `alert-dispatch-queue` (the read half is separate from H1's write-only
  store — claiming is a state transition, so no "list pending" exists),
  `recipient-resolver` (A1.9's re-check and the endpoint read are deliberately one
  lookup) and `alert-renderer` (the outbox stores `template_id` + params and never prose,
  because A1.3 must be able to drop the zone-derived parameters). D6's numbers live in
  the versioned `core/config/delivery-params.ts` so a replayed September expires what
  September expired. D7 is the never-send module (written as `core/alerts/never-send.ts`;
  moved to `packages/contracts/src/never-send.ts` on 2026-09-22 so the web catalogs could
  be linted by the same list): 9 never-send rules + 3 footer
  obligations, Bulgarian and English, CI-10 §5.5 exemptions, and whole-string
  allowlisting for the product's own honest copy — a per-word allowlist is how a policy
  dies. `dispatched_at` is stamped **before** the provider call, being the number the p95
  SLO is measured against. A missing adapter releases rather than fails: it is a deploy
  mistake, the row is still deliverable, and D6's 600 s queue-age alarm is the escalation.
  **Done when:** a seeded direct-send in app code fails CI — `boundary.test.ts`, 2 tests.*
- [x] **H3 — Per-(zone,event) state machine + zone-creation seeding.** Spec:
  ADR-004 D3 as amended by A16 (14 H4). Needs: H1.
  *2026-09-10: the ladder D3 describes now has a table behind it. Port
  `core/ports/alert-state-store.ts` splits the read half (`loadStates`,
  `loadStatesForEvents`, `lastNotifiedByZone`) from the write half, so a merge can read
  every zone following an event without being able to write one. The adapter
  `adapters/db/pg-alert-state-store.ts` is five `unnest` statements and opens no
  transaction of its own — D1 requires the state change and the outbox row to be atomic,
  which only holds if the caller can hand both stores the same client after a `BEGIN`.
  The upsert writes whole rows rather than merging, because a replayed decision must
  reproduce the row it describes including the columns it *cleared*; an unknown
  `public_id` fails the statement whole through a `LEFT JOIN` into a `NOT NULL` column
  instead of silently dropping one pair. A1.8's seeding is a pure plan,
  `core/registry/zone-seed-plan.ts`: every candidate runs through the real `decideAlert`
  with `zoneCreation: true` so the seed cannot drift from the gate, and any outcome that
  is not `seed` or `suppress` throws rather than being written. The cross-event
  suppression instant is `max(last_notified_at)`, so a seeded pair — which sent nothing —
  is simply absent from the map rather than opening a window it never earned. **Done
  when:** S13 is green end-to-end through the `alert` replay engine (zero pushes at zone
  creation; the seeded fires returning only in the next 09:00 digest), and the database
  half is asserted against a real Postgres in `pg-alert-state-store.integration.test.ts`
  — including that `alert_states` cascades with its zone, which is the only thing making
  "a zone deleted and re-created re-seeds from scratch" true, and that the runtime role
  may DELETE here, which it may not in the outbox. That integration file is unexecuted on
  this machine (no Docker daemon); CI runs it under `FIRE_WATCH_REQUIRE_DOCKER=1`, which
  turns the skip into a failure.*

  *2026-09-23 — live evaluation loop implemented: `core/alerts/evaluation-cycle.ts` over
  the shared per-account decision `core/alerts/account-decision.ts` (the replay engine now
  calls it too; CI-1/CI-2 replay output byte-identical to the pre-refactor baseline under
  two TZ/locale pairs), `core/alerts/zone-match.ts`, migration 009 (cursor + evaluated
  events), `pg-alert-evaluation-store.ts` (one transaction per batch, FOR SHARE fence on
  `clustering_runs`), and `pg-zone-seed-candidate-reader.ts`. Wired in the worker but
  disabled at runtime by three blockers: zone keyring unset, routing unarmed (H2/D7),
  cadence unratified. Gaps: `fire_events.score` is never written live so every event is
  below threshold; digest pass unwired; the seed reader is not yet passed to
  `pg-zone-creation`. Integration test unexecuted (no Docker).*

  *2026-09-26 (wave G) — digest pass, core half. `core/alerts/digest-pass.ts` collects the
  `defer`/`seed` debts per account through the pure `produceDigest` (send / hold for quiet
  hours / suppress over a quiet map), one transaction per account, with ports
  `core/ports/alert-digest-routing.ts` and `alert-digest-store.ts`. Migration **018**
  `alert_digest_log` is both the decision record and the watermark (last spent window =
  newest `send`/`suppress` over the account's zones, written in the same transaction as the
  outbox rows; `UNIQUE (zone, window, outcome)` means a conflicting `send` writes no outbox
  row). Personal, zone-keyed, cascade-erased: registered in the erasure plan
  (`erasure_plan_v5`), account export, erasure drill seed and schema test; deliberately
  **not** a purge target yet — a naive cutoff would reset the watermark and re-owe a window,
  so its retention is an open founder item. Still **not** wired: no Postgres adapter for
  the store, not in the worker, so `digest_pass_unwired` stays in `ALERT_EVALUATION_GAPS`.
  `docs/legal/ropa.md` and `breach-runbook.md` omit both 014 and 018 (legal docs, left for
  the founder).*
  *2026-09-26 (wave G, continued) — the live digest pass is built and wired, disabled like
  the evaluation loop. Migration **018** `alert_digest_log` and `core/alerts/digest-pass.ts`
  (`runAlertDigestCycle`, one transaction per account, watermark derived from the log) had
  landed without a test, an adapter or a caller. Added: `digest-pass.test.ts` (25 tests:
  send/hold/suppress/none, the held window re-sent under its own subkey, undeliverable and
  copy-less groups spending nothing, the lost-race guard, A1.12's nearest-zone fold, A1.8's
  seed-after-window rule, per-account rollback, id-free report; six mutations of the core
  each fail a test); `adapters/db/pg-alert-digest-store.ts` (account `FOR SHARE` against
  erasure, watermark = newest spent window over all zones incl. soft-deleted, dated by its
  **earliest** `decided_at`; digestible pairs = state ≠ `none`, not merged, not superseded,
  not invalidated, `active`/`signal_weakening`; newest evaluation `defer` from 014) with a
  unit suite and an integration suite run **as `fire_watch_app`** against PostGIS 16-3.4 —
  7/7 green here, and four SQL mutations (min→max, invalidated kept, no `FOR SHARE`,
  deleted zones dropped from the watermark) each fail it; `app/alert-digest-wiring.ts` +
  reporter + `observeAlertDigest` (loop metrics + the A1.12 deferral counter). The worker
  reports `alert_digest_disabled` with `zone_keyring_unset`, `digest_routing_unarmed`,
  `cadence_unratified` (`ALERT_DIGEST_CADENCE` is null: tick interval and account page size
  are founder numbers). The evaluation gap is now `digest_pass_disabled`, reported only
  while the digest loop is not running beside it. **Known limit:** decision-log rows stay on
  the event they were taken on, so after a merge/reignition fold the survivor's pair is
  owed as `active` rather than `deferred` — still listed, only the kind label is lost, and
  the replay loses it the same way (its debts do not follow a fold). Still open: digest routing/template (H2/D7), the cadence, and the 018
  retention (the watermark-keeping purge landed in 019, see I4).*
- [~] **H4 — Gating config + budgets + breaker + kill switch.** Spec: ADR-004
  D4/D5 as amended by A16. Needs: H1, D9. B=500/T-approve, G=2,000/10 min,
  ingest-side breaker leg, deterministic cutoff + deferred metric. **Done
  when:** budget/breaker fixtures green; kill switch rehearsed in staging.
  *2026-09-10, not ticked — the code is written, the acceptance is not met. Landed:
  `core/config/alert-budgets.ts` (B, G, the G window, the breaker's ratio, A1.4's
  self-approval caps and A1.12's paging deadline, with `clampToShipped` folding a
  caller's parameters towards the stricter of theirs and git's, field by field — which is
  what makes "no runtime knob can raise them" structural rather than documentary);
  `core/alerts/budget-cutoff.ts` (A1.12's deterministic cut, ranked by
  `(priority, decided_at, id)` with the id compared numerically for bigints and
  lexicographically for uuids, continuing an event's `budget_seq` across decision
  transactions rather than restarting it); `core/alerts/dispatch-breaker.ts` (kill switch,
  G, and the anomaly breaker as one verdict over claiming, with the halt order fixed:
  kill switch, then the latch, then an unmeasurable rate, then G, then the breaker);
  `core/observability/alert-metrics.ts` (A1.12's three series and its two pages, as
  declarations and arithmetic, with no registry client in `core`). The ingest-side leg
  was already `core/ingest/anomaly-breaker.ts`. **Two things block the tick, and neither
  is code.** (1) No document in this repo gives the breaker's absolute floor a value — D5
  writes `max(5x seasonal baseline, floor)`, A1.5 says "an absolute floor" and 05 §5.2.3
  says the same — so `breaker.floorSendsPerWindow` ships `null`, `dispatchAllowance`
  reports the breaker `unarmed`, and G is the only enforced ceiling on a runaway. With no
  floor the ratio leg alone would halt dispatch at the first real fire of a quiet spring
  (five times a baseline of two is ten), which is the exact failure the floor exists to
  prevent. Pinning it is a founder/security call under 05 A2 and a version bump of
  `alert_budgets_v1`. (2) "Budget/breaker fixtures green" has no scenario in the GATES
  §1.1 register to be green, and "kill switch rehearsed in staging" has no staging host.
  Also unconsumed: `selfApprovalCaps` (A1.4's "one per event, <= 2 per rolling 24 h") is
  declared but enforced nowhere — the count is not decidable from a single row, so it
  belongs to the approval surface, which is not built.*
  *2026-09-23 — dispatch loop built and wired (`app/dispatch-wiring.ts`, 10 s,
  batch 100, own pool; SKIP LOCKED claim, abandoned/orphaned-claim recovery; kill
  switch in `FIRE_WATCH_STATE_DIR`). Off by default: `FIRE_WATCH_ALERT_DISPATCH_ENABLED`
  must be `true`, and it must stay off — `REVIEWED_TEMPLATES` is empty (H6), so
  rendering fails closed. Breaker floor/baseline null (unarmed); G counts dispatched
  rows only; no `claimed_at` lease column yet.*
  *2026-09-25 — claim lease: migration **015** adds `alert_outbox.claimed_at` (CHECK: a claimed row has one; partial index). The start-up "release every claimed row" step is gone; each dispatch cycle first returns claims older than `CLAIM_LEASE_MS` (120 s) to `pending` (`releaseExpiredClaims`, report `expiredLeases`) — safe with several dispatchers. No send starts with less than `CLAIM_SEND_WINDOW_MS` (30 s) of lease left (`claim_lease_exhausted`); a unit test fails if the slowest provider timeout + rate-limit wait exceeds the window. Every settle is fenced on `claimed_at`, so a dispatcher that outlived its lease cannot overwrite the newer claim. Integration tests written, unrun; migration 015 never run on Postgres.*
  *2026-10-27 — singleton guard: the ingest, alert-evaluation and dispatch loops each run under a session-level Postgres advisory lock (class 7020, one fixed key per loop; port `core/ports/loop-lock.ts`, adapter `adapters/db/pg-loop-lock.ts`, own 3-connection pool `<app>-loop-locks`). A worker that finds a loop's lock held skips that cycle — no run, no report, no heartbeat — counts it in `fw_loop_skipped_total{loop,reason}` (no alert rule reads it, so a standby never pages) and logs the first skip of a streak, every 60th, and the takeover. OPERATIONS §9.3 rule 1 and ADR-004 D1's "single dispatcher" are now enforced rather than assumed. Postgres integration test proves two workers' cycles of one loop never overlap and a killed holder frees the lock. Still unlocked by design: identity, digest, monitors and the other loops; the migration lock §9.3 rule 3 describes does not exist (the worker does not run migrations on boot). Not ticked.*
  *2026-10-27 — dispatch retry backoff: migration **033** adds `alert_outbox.delivery_attempts` (CHECK >= 0) and `next_attempt_at`; the claim passes over rows whose retry is not due. A failed attempt — transient provider error, adapter throw, or render throw (previously abandoned `claimed` and re-rendered every cycle) — releases the row with a jittered exponential wait (`core/alerts/delivery-retry.ts`; clock and random draw injected, so deterministic in tests), and the attempt that reaches the cap closes it `failed` with `last_error` = `retry_exhausted:<last error>` (render failures carry `render_failed:`). Cool-off releases, spent leases, a missing adapter and abandoned/expired claims spend no attempt. Founder review: `delivery_params` v2 `retry` = maxAttempts 6, baseDelaySeconds 20, maxDelaySeconds 600, jitterRatio 0.5 (nominal total wait 620 s, inside push's 1800 s TTL). Erasure plan v6 keeps both columns; export schema and codegen updated. Gap: a resolver (port) throw still abandons the claim without counting an attempt.*
  *2026-10-30 — breaker floor 1,000 / 10 min in `alert_budgets_v2`, provisional (thresholds-ops H4, `377aa53`). Left: fixtures, rehearsal, staging.*
- [~] **H5 — Channel adapters + token buckets.** Spec: ADR-004 D6. Needs: H2.
  Web push (TTL 1800 s), Telegram 25/s, email 12/s; queue expiry 6 h;
  dispatch-time liveness re-check (14 M3). **Done when:** physical-device push
  test done (L-5).
  *2026-09-18, not ticked — the code is written, the acceptance is not met. Landed under
  `adapters/alerts/channels/`: `token-bucket.ts` (D6's per-channel pacing) and
  `rate-limited-channel.ts` (the decorator that waits for a token, at most 2 s — the
  gateway is sequential, so a longer wait would stall every other channel — and reports
  `transient` past that); `channel-rates.ts` (push 300/s, Telegram 25/s, email 12/s);
  `provider-http.ts` (one timed, redirect-refusing, secret-redacting request helper the
  three adapters share); `web-push/` (RFC 8292 VAPID and RFC 8291 `aes128gcm` in
  `node:crypto`, the Appendix A vector byte for byte, 404/410 → `reprompt`, 401/403 →
  transient because the failure is ours, 429 pauses the push-service host); `telegram/`
  (Bot API `sendMessage`, 403 and "chat not found" → `prune`, `migrate_to_chat_id` →
  `prune`, `retry_after` pauses the whole channel); `email/` (SES v2 `SendEmail` with a
  hand-rolled SigV4 that passes the AWS documentation vectors; throttles and quota
  errors pause the channel, credential errors stay transient, never `prune`). Config
  reads each provider as a group or not at all (`FIRE_WATCH_VAPID_*`,
  `FIRE_WATCH_TELEGRAM_BOT_TOKEN`, `FIRE_WATCH_SES_*`), naming missing variables and
  never values; `app/alert-wiring.ts` `createLiveChannels` builds each configured
  adapter behind its bucket and turns a shape error into a `ConfigError` that names the
  variable group. Queue expiry and the liveness re-check were already H2. **Not done, by
  design or by circumstance:** the physical-device push test (L-5) needs a VAPID pair
  and a device this machine has neither of; nothing dispatches through the live
  channels yet — the worker's dispatch loop is not built, and `createLiveChannels` has
  one consumer, its test; SES bounces and complaints arrive asynchronously over SNS, so
  the email adapter never returns `prune` and a bounce handler is its own task;
  Telegram's per-chat 1 msg/s is not enforced (one alert per chat per event makes it
  moot until digests exist); the service-worker-side localisation 08 §5.4.3 mentions
  needs a template key on the outbound message, which is H6's call.*
  *2026-09-23 — channels are driven by the live dispatch loop (see H4). Gaps: no
  locale column (everyone gets `bg`), no double-opt-in/reprompt columns (I3), a
  row/subscription channel mismatch is unchecked.*
  *2026-09-25 — channel agreement + locale: migration **015** adds `alert_outbox.locale` (NOT NULL DEFAULT 'bg', CHECK bg/en), threaded row → renderer → `OutboundMessage.locale`; dispatch stays fail-closed while `REVIEWED_TEMPLATES` is empty. The recipient resolver returns the subscription's channel; a row whose channel differs closes `failed` / `channel_mismatch: …`, never sent, counted as `channelMismatches`. Erasure plan **v4** keeps `claimed_at` and `locale` through pseudonymization; the account export includes both. Open: where the locale comes from (no account/subscription language yet), a dedicated mismatch status, SES `Content-Language`.*
  *2026-09-25 (wave C) — the SES channel sends `Content-Language: <OutboundMessage.locale>` via SES v2 `Content.Simple.Headers`, with tests. Locale source still open.*
  *2026-10-13 — SES bounce/complaint feedback (the gap above): `POST /api/v1/hooks/ses-feedback`, registered only when `FIRE_WATCH_SES_FEEDBACK_TOPIC_ARN` is set (`app/ses-feedback-wiring.ts`, own one-connection pool, independent of the auth and channel flags, exempt from the probe limiter, 512 KiB route body limit). `adapters/mail/sns-verifier.ts` (outside `alerts/channels/`, so the gateway depcruise rule holds) checks topic, freshness and the SNS v1/v2 signature against a cert fetched only from `sns.<region>.amazonaws.com`, and confirms subscriptions; `core/alerts/email-feedback.ts` suppresses on permanent bounces and complaints (not `not-spam`), ignores transient/undetermined bounces; `pg-email-suppression.ts` sets `revoked_at` on every live email subscription for the address (no migration — `fire_watch_app` already has UPDATE). Status codes follow SNS retry rules (401/400 refused, 5xx retried, unreadable feedback 200 + log). Logs carry ids and counts, never addresses. Unit tests plus a Postgres integration test (5/5 on 16.4). Still open: the in-app "your alerts stopped" notice (and a `revoked_reason` column if it needs one), and real AWS wiring is untested — no account yet. Not ticked.*
- [x] **H6 — Templates + CI-10/CI-11 wording lints.** Spec: A12 contract. Needs:
  A12, F5. Product-authored lint fixtures (good-must-pass / bad-must-fail); DST
  fixture S14. **Done when:** lints green with the fixture corpus; S14 green.
  *2026-09-24 — done-when met, uncommitted. `core/alerts/templates/`: EN/BG copy catalogue
  (frozen entries verbatim from GLOSSARY, own-voice entries in a pending register, LANCE
  clauses taken from `CREDITS`), pure `renderAlertTemplate` for `new_fire.v1`,
  `escalation.v1`, `digest.v1` over push (480 chars) / Telegram (3000) / email in bg and
  en, a good-must-pass / bad-must-fail lint corpus with pinned rule ids; CI-10 over the full
  rendered matrix; CI-11 `glossary-sync.test.ts` against `docs/GLOSSARY.md`; S14 renders
  every send across 25 Oct 2026 and 28 Mar 2027 in Europe/Sofia. The gateway registers only
  templates whose copy is reviewed — none today — so nothing is armed until the 25 own-voice
  keys are approved. `alert-footer` attribution findings closed. Open: `alert-wiring.ts`
  does not use `lintContextFor` yet; BG footer carries LANCE in English; brand in the push
  title; locale default; the ambiguous 03:30 on 25 Oct; GLOSSARY §3b EN/BG mismatch; wind
  copy + ECMWF licence; BG-ALERT pointer; deep-link base URL; template parameter privacy
  for the erasure plan; `placeName` source; "3 200" vs "3200".*
  *2026-09-25 — follow-up: `app/alert-wiring.ts` builds its never-send lint context with `lintContextFor(templateId, templateParams)`.*
- [~] **H7 — Explainability surfaces.** Spec: 07 §5.5; IP WP6. Needs: H3.
  "Why this alert?" / "Why no alert?".
  *2026-09-23 — core only, uncommitted: `core/alerts/explain.ts`
  (`explainDecision`, `explainPersisted`, 16 codes in `EXPLANATION_BRANCHES`, 41
  tests). No route: 07 §5.5.6 gives no shape, and "Why no alert?" is IP descope item 6
  yet specified in 07 — founder call. Defer/suppress reasons are not persisted (needs a
  decision-log migration); `alert_states` has no `rule_version`; outside-radius,
  delivery-failed and source-outage are not produced by `decideAlert`.*
  *2026-09-25 — decision log built, still unticked: migration **014** `alert_decision_log` (append-only for `fire_watch_app`, zone ON DELETE CASCADE, backup class personal, unique per zone/event/trigger seq/pass, code + reason + `rule_version`, no score or copy), written in the evaluation loop's D1 transaction; `explainPersisted` rebuilds all 13 defer/suppress branches from it. Erasure plan v3, account export and an unarmed purge (`purge_alert_decision_log`) cover it. Not yet: HTTP route (founder), seed-pass logging, retention, migration 014 on Postgres.*
  *2026-09-25 — seed-pass logging done: `createWatchZone` writes one `alert_decision_log` row per seed candidate (seed/suppress, reason, rule version, `fire_event_id`, seq, `pass='zone_creation'`) in the zone-creation transaction; nothing is logged if the upsert fails; entries carry no coordinate or distance.*
  *2026-10-30 — ship, not descope; shape ruled (data-policy H7). The route is FD-1.*
  *2026-12-21 — FD-1 serves the latest logged decision for a live zone owned by the session. The live event page now offers a signed-in checker. Zone choices contain only IDs and names. English draft copy covers all logged codes and missing decisions. Bulgarian localization, copy approval and direct notification links remain open.*
  *2026-12-25 — The explanation panel is in Bulgarian and English ([record](decisions/founder-2026-12-24/web.md), H7-copy). Open: links from a notification to its explanation.*
- [~] **H8 — Shadow-diff machinery as code.** Spec: A8. Needs: H1–H4.
  `events_shadow`/`alerts_shadow`, nightly diff report, fixture-refresh policy,
  "what you would have received" beta UI hook. **Done when:** one nightly report
  generated in staging.
  *2026-09-23 — machinery built, uncommitted: migration **006**
  `events_shadow`/`alerts_shadow`, pure `core/shadow/` (event matching minJaccard 0.5,
  12 diff kinds, explanations), pg reader/store, `shadow-diff` CLI; fixture-refresh
  policy in `server/fixtures/README.md`. 113 unit tests; 11 integration tests skip
  without Docker. Done-when (a nightly report in staging) needs a host. Open:
  `decided_at` tolerance (null), UTC vs Sofia day, explanations file location, zone
  ids in reports (personal data), beta route shape/auth, who drives the candidate
  writer, the nightly schedule.*
- [ ] **H9 — Live shadow (Mar–Apr) + staged enablement.** Spec: L-1; A5 WP6
  split. Needs: H1–H8, I-track zones. ≥2 weeks, every diff explained; the 25 Oct
  2026-style DST check applies to the spring-forward night (28 Mar 2027).
  **Done when:** shadow gate signed off in GATES.

## Track I — WP7 zones, accounts, GDPR (starts earlier than Feb 2027 per A8)

- [~] **I1 — Accounts + auth.** Spec: 05 §5.4 C1–C4 via A8. Needs: B4.
  *2026-09-23 — server side to C1–C2 (magic link) built, uncommitted: migration
  **007** (`accounts.email`, `auth_link_requests`, `account_sessions`; token hashes
  only), `core/auth/` policy + flows (15 min single-use links, 3/address/hour under an
  advisory lock, UA-family binding, explicit POST "Continue"), `__Host-fw_session`
  cookie with 30-day sliding expiry, Origin checks, routes `POST /api/v1/auth/
  {link,continue,logout}`. **Not registered in the API**: no `AuthMailer`
  implementation until the founder picks the auth-mail sender/subdomain and landing
  URL; allowed-origins env var and per-IP limits undecided. Not built: OAuth (C2),
  staff plane (C3), draft→publish audit (C4).*
  *2026-09-25 — sign-in built and wired, off by default: `adapters/mail/ses-auth-mailer.ts` (SES v2 over the email channel's transport only — sigv4 + provider-http, depcruise rule `auth-mailer-reuses-transport-only`; EU region enforced; token in the link fragment; token, link, recipient and keys redacted; errors carry status + SES error type only). Copy `core/auth/sign-in-mail-copy.ts` is bg+en, own-voice, never-send-linted, pending founder review. `app/auth-wiring.ts` registers the auth routes only when `FIRE_WATCH_AUTH_ENABLED=true`; `loadConfig` refuses the flag without the full mailer config (sender, mail domain, https landing URL, exact allowed origins, SES EU region + keys; no defaults; README rows). Tests: off → 404; incomplete config refused; an SES failure echoing the request leaves no token, link or address in the log. Not ticked: no verified SES identity/keys, account migrations never run on Postgres, copy unreviewed, no web landing reads `#token`.*
  *2026-09-25 (wave C) — `GET /api/v1/account` added (`signed_in`, `session_expires_at` only; no email or id); every account route shares the `PgSignInFlows.authenticate` guard behind `FIRE_WATCH_AUTH_ENABLED` (off → 404 for all, tested; a real `createProcessLog` sink shows no address, zone name, coordinates, tokens or account id in logs). Web: `/sign-in` form (neutral sent state, 429 + Retry-After, invalid address) and `/sign-in/continue` landing — `boot()` strips `#token` before the first await, the token is exchanged only on Continue (mail scanners prefetch links), refusal states expired/used/invalid/replaced/other-browser; signed-in indicator + sign-out in Settings; auth off = absent. Lazy page chunk 1.45 kB gz (CI-12 lazy role `page`, no budget); 27 `signIn.*` strings pending founder review; 29 unit + 8 e2e token-hygiene tests; both routes in the CI-18 table. Follow-ups: machine-readable problem `code` (web maps refusals by English title), mailer landing `/sign-in/continue#token=…`, `__Host-` cookie over local http.*
  *2026-09-26 (wave D) — wave C follow-ups closed (code only, unticked). Every problem document on the account surface (auth, account, export, zones, channels) and both problem-handler fallbacks carries a stable `code` extension member from `@fire-watch/contracts` `PROBLEM_CODES` (24 codes, one per meaning; titles unchanged); data routes (snapshot, stream, client-config, EFFIS) stay status-only apart from the fallbacks' `request_refused`/`internal_error`. `server/src/adapters/http/problem-codes.test.ts` proves the emitted set equals the union. The web (`sign-in.ts` `SIGN_IN_READING_BY_CODE`, total over `ProblemCode`) reads only `code` (title fallback dropped — no older server exists); a missing/unknown code reads as "invalid" for `continue`, "failed" otherwise. `sign-in.e2e.ts` uses the shared `web/e2e/harness/load-margin.ts` (`within()`, also used by t2-failover). README documents the landing URL as `https://<host>/sign-in/continue` (path not validated — the web moves a token from any path). Still open: `__Host-` cookie over local http, SES identity, migrations on Postgres.*
  *2026-10-22 — staff plane pure rules built (code only, unticked): `core/staff/staff-policy.ts` (the four §5.4.3 roles as one permission table — editors hold no `notification.*`, alert-operators no `incident.*`, admin inherits neither; nothing is permitted before the second factor; `decideBroadcastApproval` = A3 two-person rule, compares people not roles), `core/staff/incident-log-workflow.ts` (C4: versioned draft → in_review → published; review only when the entry triggers notifications or is major; no contributor to a version may review it; any edit during review withdraws it; revising a published version opens N+1), `core/staff/staff-audit.ts` (actor, action, entity, canonical-JSON before/after SHA-256, IP, time; SHA-256 behind a port), `adapters/crypto/totp.ts` (RFC 6238/4226 vectors pinned, ±1 step, replay refused at or before the last used step, ten 80-bit recovery codes stored as SHA-256, `otpauth://` URI). Still open: OAuth (C2; Google/Apple client credentials and account linking by verified email vs provider `sub` are founder decisions), WebAuthn, staff tables + migration (026) and staff session namespace/subdomain, incident-log tables and admin routes (L-15), mail sender/domain (founder).*
  *2026-10-22 (later) — staff storage built (code only, unticked): migration **026** (`staff_members`, `staff_role_grants`, `staff_totp_factors` (sealed secret + `last_used_step`), `staff_recovery_codes` (SHA-256 only), append-only `staff_audit_log` with a SECURITY DEFINER purge; `incident_log_entries`, `incident_log_versions` (a freeze trigger refuses any change to a published version; one open version per entry), `incident_log_version_contributors`). Adapters `pg-staff-store.ts` (TOTP step advance and recovery-code consume are single guarded UPDATEs, refused for a disabled member; re-enrollment voids the old codes) and `pg-incident-log-store.ts` (each write is a compare-and-set on the version the caller decided from, with its audit row in the same transaction; a published version is revised as N+1). Role and action CHECK lists are pinned to `STAFF_ROLES`/`STAFF_AUDIT_ACTIONS` by a unit test; a Postgres integration test covers TOTP replay under a race, racing CAS writes, the freeze trigger and a re-hashable audit trail. The staff tables are personal for backup but not account data: `ERASURE_OUT_OF_SCOPE` names them, so account erasure/export stay total over every other personal table; staff off-boarding erasure is an open item. Next migration **027**. Still open: OAuth (C2, founder), WebAuthn, staff sessions + admin routes (L-15), mail sender/domain (founder), staff off-boarding procedure.*
  *2026-10-22 (WebAuthn) — staff WebAuthn second factor built (code only, unticked): `adapters/crypto/webauthn.ts` verifies registration (§7.1) and assertion (§7.2) with no dependency — a strict CTAP2 CBOR subset, `none` attestation only (the staff plane trusts the enrolling member's live session, not a vendor), ES256/EdDSA/RS256 (RSA modulus ≥ 2048) via `node:crypto`, user verification required by default, cross-origin/`topOrigin` refused, and the §6.1.1 counter rule (both zero for a synced passkey, otherwise strictly greater). Migration **027** `staff_webauthn_credentials` (credential id unique across the plane, COSE key as stored, algorithm CHECK pinned to the verifier by a unit test, `backup_eligible` kept, no DELETE grant); `pg-staff-store.ts` enrolls with its audit row (`staff.second_factor_enrolled`) in one transaction and advances the counter with a guarded UPDATE, so a racing or replayed assertion cannot win twice (Postgres integration test). Next migration **028**. Still open: challenge storage in the staff session, staff sessions + admin routes (L-15), credential removal route, OAuth (C2, founder), mail sender/domain (founder), staff off-boarding procedure. Seen while testing: the incident-log race test flakes (~1 in 4) — an edit that keeps `draft` leaves (version, status) unchanged, so a submit that raced it still matches its expected version and both write.* *2026-10-22 (edit_seq) — race fixed: migration **028** adds `incident_log_versions.edit_seq`, bumped by every in-place update; the store's CAS compares it with `expected.editSeq` (read from `findLatest`), so a submit decided from a draft that was edited since is a conflict. Deterministic Postgres test added; the race test 5/5. Next migration **029**.* *2026-10-22 (sessions) — staff sessions built (code only, unticked): migration **029** `staff_sessions` (token SHA-256 only, 10-minute pending window before the second factor, 30-minute sliding idle, 12-hour absolute; one pending WebAuthn challenge per session, taken atomically so a racing ceremony gets none), `DELETE` on `staff_webauthn_credentials` and audit action `staff.second_factor_removed`. Pure policy `core/staff/staff-session-policy.ts`, flows `core/staff/staff-session.ts` (WebAuthn assertion/registration, recovery code, first-key enrollment issues recovery codes), `pg-staff-session-store.ts`: elevation is a CAS that rotates the token hash and audits `staff.sign_in` in the same transaction; sign-out audits `staff.sign_out`. `pg-staff-store.ts`: key removal locks the member and refuses the last factor (racing removals cannot strip both), revoking the sessions that key let in; member disable revokes every session; role changes are audited only when they change. Postgres integration tests added. Known: two pending sessions of a member with no factor can each enroll a first key (inherent to first enrollment after primary sign-in). Next migration **030**. Still open: staff HTTP routes, subdomain and cookie, plus primary staff sign-in (needs the mail sender), TOTP sign-in wiring (no unseal adapter) and TOTP removal, the L-15 admin UI, OAuth (C2, founder), mail sender/domain (founder), staff off-boarding procedure.* *2026-10-22 (TOTP + off-boarding) — built (code only, unticked): `adapters/crypto/aes-gcm-totp-sealer.ts` (AES-256-GCM, AAD `fire-watch/staff-totp/v1|<staffId>|<keyId>`, retired keys open) and `createStaffTotpCodes`; `useTotpCode` elevates a pending session through the `advanceTotpStep` CAS and audits `staff.sign_in` with method `totp`; wrong TOTP and recovery codes are counted per session (malformed ones are not) and the fifth (`STAFF_SESSION_POLICY.maxSecondFactorFailures`) revokes it, audited `staff.sign_out` with its reason. `removeTotpFactor` refuses the last second factor and ends the sessions TOTP signed; `offboardMember` disables, ends every session and deletes every credential, the TOTP factor, recovery codes and role grants with one `staff.manage` audit row (also finishes an already disabled member; a repeat is a no-op). Migration **030** (`DELETE` on `staff_totp_factors`, `staff_sessions.second_factor_failures`); procedure in `docs/runbooks/06-staff-offboarding.md`. Postgres integration test `pg-staff-totp-offboarding.integration.test.ts` 5/5 on colima `fwtest`; codegen regenerated. Next migration **031**. Still open: TOTP enrollment flow and the sealer keyring env wiring, staff HTTP routes/subdomain/cookie and the operator entry point (L-15), primary staff sign-in (mail sender, founder), re-admitting an off-boarded member, OAuth (C2, founder).* *2026-10-22 (TOTP enrollment) — built (code only, unticked): `beginTotpEnrollment` issues a secret (shown once as base32 + `otpauth://` URI, issuer set in `createStaffTotpCodes`), seals it and parks it in the session's challenge slot for the challenge's five minutes; `finishTotpEnrollment` confirms it with a code from the app, enrolls the factor, replaces the recovery codes (printed once) and elevates a pending first-factor session (method `totp`); a wrong code puts the secret back and is not counted, and the confirming code's step is burnt. Migration **031**: challenge purpose `totp.enroll` and `staff_sessions.challenge_key_id` (set exactly for that purpose; every slot-clearing statement clears it). `app/staff-totp-config.ts` reads `FIRE_WATCH_STAFF_TOTP_KEY_ID`/`_KEY`/`_KEYS_RETIRED` (parsing shared with the zone keyring in `app/keyring-env.ts`; README rows). Postgres integration tests on colima `fwtest`, 031 up/down/up clean, codegen regenerated. Next migration **032**. Still open: staff HTTP routes/subdomain/cookie and the operator entry point that loads the keyring (L-15), primary staff sign-in (mail sender, founder), re-admitting an off-boarded member, OAuth (C2, founder), the real TOTP key in the secret store (owner).* *2026-10-27 (re-admission) — built (code only, unticked, no migration): `readmitStaffMember` (`staff.manage`, never on oneself) re-enables an off-boarded member with a new role set in one transaction under the member's row lock, audited as one `staff.manage` row; a disabled member that still holds a credential, a TOTP factor, recovery codes, a role grant or an open session is refused `not_offboarded` (off-board first, so no old factor returns), a live one `already_live`. The member returns with no second factor and enrolls afresh from a pending session; runbook 06 §2/§3.3 updated. Postgres integration test 8/8 on colima `fwtest`. Still open: staff HTTP routes/subdomain/cookie and the operator entry point that loads the keyring (L-15), primary staff sign-in (mail sender, founder), OAuth (C2, founder), the real TOTP key in the secret store (owner).*
  *2026-10-27 — staff session and member HTTP routes built (code only, unticked; not registered in `api.ts`): `adapters/http/staff-session-route.ts` (`/api/v1/staff/session` — `GET` state/roles/expiries, WebAuthn challenge/assertion/registration as unpadded base64url, TOTP sign-in, TOTP enrollment + confirm, recovery code, sign-out that always clears the cookie) and `adapters/http/staff-members-route.ts` (`/api/v1/staff/members/:staffId` — passkey and TOTP removal, disable, off-board, re-admit, replace roles; non-uuid ids 404). Every answer `no-store`, Origin-checked; elevation rotates the cookie and sends exactly one `Set-Cookie`; a dead session gets `not_signed_in` and a cleared cookie. The cookie is a port (`StaffSessionCookie`; `staffSessionCookieNamed` gives `HttpOnly; Secure; SameSite=Strict; Path=/`) because its name and host are undecided. 11 new problem codes (`staff_challenge_unusable`, `staff_second_factor_refused`, `staff_code_invalid`, `staff_credential_taken`, `staff_label_invalid`, `staff_self_change`, `staff_member_not_found`, `staff_factor_not_found`, `staff_last_second_factor`, `staff_member_live`, `staff_member_not_offboarded`); an unknown key and a bad signature share one code. No migration. Still open: the staff cookie name and host and registering these routes with the curation routes (L-15), the operator entry point that loads the keyring, primary staff sign-in (mail sender, founder), OAuth (C2, founder), the real TOTP key in the secret store (owner).*
- [~] **I2 — Watch zones.** Spec: ADR-004 D8 as amended by A16. Needs: I1.
  ~1 km coarsening ON, app-layer encryption, coarse grid index, min radius ≥2 km
  UI rule. **Done when:** stored zones verifiably coarsened + encrypted.
  *2026-09-23 — server side built, uncommitted, not ticked: ~1 km coarsening
  (`core/zones/zone-geometry.ts`), radius 2–30 km (default 10), coarse grid key,
  centre sealed with AES-256-GCM behind `ZoneCentreCipher` (key id per ciphertext,
  active + retired keys from `FIRE_WATCH_ZONE_KEY_ID`/`_KEY`/`_KEYS_RETIRED`); creation
  is one transaction wired to the A1.8 seed plan. Tests prove the stored centre is
  coarsened and ciphertext and that no plaintext coordinate reaches SQL parameters,
  responses or logs — the done-when, but only against the fake driver; the Postgres
  run is outstanding. Routes `GET/POST /api/v1/zones`, `DELETE /api/v1/zones/:id` are
  not registered (they authenticate through I1). Open: seed-candidate reader, live
  zone matcher, key re-encryption job, polygon zones, zone edit.*
  *2026-09-25 — seed reader wired by default into zone creation; SQL gets only integer index-cell ranges (±1 cell, never the envelope floats whose midpoint is the centre). Seed pass logged to `alert_decision_log` (see H7). Zone-centre key rotation: `core/zones/rotate-zone-centre-keys.ts` + `adapters/db/pg-zone-centre-rekey-store.ts` + `app/zone-key-rotation-cli.ts` (`pnpm --filter server zone-key-rotation [--batch-size] [--max-batches] [--dry-run]`): idempotent, resumable per-batch transactions, FOR UPDATE + CAS, verify-before-write, report of key ids and counts only; exit 0/1/2/3. No migration (007 columns suffice). Live matcher already exists (`zone-match.ts`). No-plaintext property tests; integration tests unrun. Zone routes still unregistered pending I1 going live.*
  *2026-09-25 (wave C) — zone routes (`GET|POST /api/v1/zones`, `DELETE /api/v1/zones/:id`) registered by `app/auth-wiring.ts` only when `FIRE_WATCH_ZONE_KEY_ID`/`FIRE_WATCH_ZONE_KEY` are set (api.ts loads the keyring, logs key ids only); without a keyring they are 404. Docker-gated `app/auth-wiring.integration.test.ts` (create → list → export, isolated between accounts) written, not run.*
  *2026-12-21 — Verified radius zones through the production HTTP wiring against disposable PostGIS. The 1,999 m request fails and 2,000 m succeeds. With default coarsening the persisted ciphertext opens to the snapped centre, the legacy area stays null, and creation, listing and export omit the original coordinates. The other account sees an empty list. Polygon editing and the L-10 gate remain open.*
  *2026-12-21 — Local-only radius editor in Settings. Run `FIRE_WATCH_ZONE_PREVIEW=1 pnpm test:e2e` with the simulated account API to exercise settlement search, save, existing event links and confirmed removal. The editor requires a loopback origin and an explicit local build flag. Use synthetic data only. Coordinates snap before transmission. Map pin and circle, channel setup, translation, production enablement and L-10 remain open.*
  *2026-12-21 — The loopback editor now draws the snapped pin and radius on a north-up settlement map using the existing GeoNames asset. Pointer moves, grid steps and reset all update the same draft. No remote tiles are requested for this preview. Channel setup, localization and L-10 remain open.*
  *2026-12-25 — The loopback editor is in Bulgarian and English. Open: channel setup and L-10.*
- [~] **I3 — Double opt-in + Telegram minimization.** Spec: ADR-004 D8. Needs: I1.
  *2026-09-24 — landed, uncommitted, not ticked. Migration 012:
  `channel_subscriptions.confirmed_at`, the Telegram endpoint CHECKed to a bare chat id, and
  a new `channel_confirmations` table (32-byte hashed single-use tokens, one ending per row,
  backup class `personal`). Core `core/channels/*`: a confirmation state machine and policy
  (email 48 h and 3 mails per address per day per 05 §5.5.3; Telegram and push unarmed), a
  pure `/start` parser that keeps the chat id only (private chats only), and the flows.
  Ports `TelegramBotApi`/`ChannelConfirmationMailer` have no implementation. The pg adapter
  runs each flow in one transaction (advisory lock 7012; a failed mail rolls back and costs
  no quota; the bot ack is sent after commit). The recipient resolver refuses unconfirmed
  channels, and the erasure plan is bumped to `erasure_plan_v2`. `channel-opt-in-route.ts`
  (confirm/link/webhook/unlink) is written and tested but not registered. Open: 012 never
  run on Postgres; no mailer or bot; founder decisions on bot identity, Telegram TTL/re-send
  limit, push confirmation, mail sender/landing URL, webhook vs polling and its secret, group
  chats, and retention of ended confirmations. Subscriptions from before 012 are not
  backfilled, so they stay pending (undispatchable) until confirmed.*
  *2026-09-25 (wave C) — channel routes registered **unarmed**: request email / Telegram link → 503 before any row is written; webhook 404 (no secret); confirm (token-only, no session, by design) and unlink live. `ChannelConfirmationMailer` and `TelegramBotApi` remain explicitly unwired ports.*
  *2026-12-21 — Implemented the GP-19 SES confirmation adapter with a separate `#confirm-email=` fragment, explicit UTC expiry and an English draft. Tested provider refusal, rollback and single-use confirmation against disposable PostGIS with a simulated SES transport. Delivery stays disabled pending the landing flow, localization, copy approval and sender provisioning.*
  *2026-12-21 — The I3 landing page removes the confirmation fragment synchronously, rejects mixed links and requires an explicit click before the sessionless POST. English draft only. Delivery stays disabled pending localization, copy approval and sender provisioning.*
  *2026-12-21 — Browser channel endpoints set a no-store policy. The production routing test covers disabled issuance without writes, sessionless single-use confirmation and owner-only unlink against PostGIS with in-memory delivery.*
  *2026-12-21 — Signed-in loopback zone preview now includes an English test form for requesting a confirmation link. The normal build excludes this form. Delivery remains disabled on the server; browser coverage uses a simulated response.*
  *2026-12-25 — The confirmation page and mail are in Bulgarian and English ([record](decisions/founder-2026-12-24/web.md), I3-copy). Delivery stays off until a sender exists.*
- [~] **I4 — Erasure pipeline.** Spec: ADR-004 D8 + A16 (14 M3). Needs: I1, H1.
  ≤30 d incl. backups; deletion cancels pending outbox in-transaction.
  **Done when:** the erasure drill (I7) passes incl. the outbox case.
  *2026-10-30 — six purge retentions armed (thresholds-ops I4, `757f0e4`); the erasure-ledger retention is counsel's. `docs/legal/ropa.md` still says "no purge job" — follow-up FD-8.*

  *2026-09-23 — code complete, uncommitted, not ticked: migration 010 (erasure ledger with
  only a hashed account id, final tombstones, triggers refusing inserts under an erased
  account, pseudonymized outbox rows that can never be requeued), `core/erasure/*` (plan,
  30-day horizon incl. backup tiers, purge planner), `pg-account-erasure.ts` (one
  transaction: account → zones → outbox locks; pending and claimed rows become
  `cancelled_erasure`), `DELETE /api/v1/account` in `account-route.ts` (not registered,
  waits with the auth routes on a mailer), and a daily purge loop in the worker whose
  retentions are all unarmed. The 12-test drill including the outbox case is written but
  has not run (no Docker). Follow-ups: the dispatcher does not hold the row lock across
  the provider call, so a committed claim can still send; zone soft-delete does not
  cancel pending outbox. Open: retentions, ledger backup class, retained template params,
  grace period, separate erasure login, restore runbook.*
  *2026-09-25 (wave C) — `DELETE /api/v1/account` wired to the production `createPgAccountEraser` on its own account pool (Origin + session, 204, cookie cleared); Docker-gated integration test (tombstone, `erasure_requests` row, dead cookie) written, not run. Erasure is immediate (no grace period).*
  *2026-09-26 (wave G, continued) — `alert_digest_log` is now a purge target, unarmed like
  the rest. Migration **019** `purge_alert_digest_log(cutoff, max_rows)` (SECURITY DEFINER,
  014's guards) deletes a row only when it is past the cutoff **and** its window is older
  than its account's newest `send`/`suppress` window (soft-deleted zones included), so the
  digest watermark — window and earliest `decided_at` — reads back unchanged and yesterday's
  window is never re-owed. `PURGE_TARGETS`/`PURGE_RETENTION` gain `alert_digest_log: null`
  (floor 0: the function protects what the pass reads). Integration-tested as
  `fire_watch_app` (watermark identical before/after, holds and never-spent accounts kept,
  per-account isolation, a watermark held only by a soft-deleted zone, row cap, future
  cutoff refused, no direct DELETE); three SQL mutations each fail it. 014's
  `purge_alert_decision_log`, until now executed nowhere, gained its own integration test
  (`pg-erasure-purge.integration.test.ts`: cutoff, cap, guards, no direct DELETE).*
  *2026-09-26 — the 2026-09-23 follow-up "zone soft-delete does not cancel pending outbox"
  is closed. ADR-004 A1.9 is normative ("in the same transaction as account/zone
  deletion"), and the dispatcher's liveness re-check alone never reached an
  `awaiting_approval` row. `adapters/db/pg-zone-deletion.ts` deletes a zone in one
  transaction: account `FOR NO KEY UPDATE` (waits out a digest pass holding it `FOR SHARE`,
  and blocks the next until commit), the account-scoped soft-delete, then every
  `pending`/`awaiting_approval`/`claimed` row of the zone closed `cancelled_erasure` under
  row locks. `DELETE /api/v1/zones/:id` uses it; `WatchZoneStore.softDelete` is removed so no
  bare delete path remains. Rows are cancelled, not pseudonymized: the soft-deleted zone
  row stays until account erasure, which rewrites the outbox rows of every zone incl.
  soft-deleted ones. A row the evaluation loop inserts after the commit (it matched before
  the delete) is `pending` and closed by the liveness re-check. Integration suite as
  `fire_watch_app` (3 tests; three SQL mutations each fail it) + 5 unit tests.*
- [~] **I5 — Privacy pages + disclaimers.** Spec: A8; 09. Needs: I1. ЗЗП/LANCE
  layered disclaimers, Esri/AWS recipients disclosed.
  *2026-09-24 — built, uncommitted, not ticked (legal review pending). `/privacy` is in the
  route table, so CI-18 sweeps it. Layer order: draft notice, short summary, full notice
  (controller, data, legal bases, recipients incl. Cloudflare CDN/R2, OpenFreeMap, Esri,
  AWS as the planned alert-email provider, mail provider TBD; sources NASA
  LANCE/EUMETSAT/Copernicus; transfers, retention, rights), then a `#disclaimer` layer (not
  an official warning, not a replacement for 112/BG-ALERT, the LANCE disclaimer rendered
  verbatim from the credits registry). Short-layer links at first run, event footer, list,
  About and Settings alerts. All 29 new keys are in `PENDING_FOUNDER_REVIEW` under a new
  `legal-notice` posture, and the draft notice stays on the page while any is pending
  (`privacy-page.test.tsx`, 16 tests). The BG legal text is an implementer draft. Never-send
  findings unchanged at 14. Open: legal review EN+BG, controller entity, retention, mail
  provider, DPF/SCC per provider (incl. Esri), the account-creation acknowledgement (05
  §5.7.1), nav vs footer placement.*
- [~] **I6 — Legal artifact set.** Spec: A8. Needs: I1–I5. DPIA (C-184/20
  position), RoPA, DPAs, LIA, breach runbook with КЗЛД-72h templates, self-serve
  export. **Done when:** the 09 launch checklist is green.
  *2026-09-24 — drafts + export built, uncommitted, not ticked (the checklist is not green).
  `docs/legal/`: README, DPIA (C-184/20 no-inference position, Art. 9(2)(a) fallback),
  RoPA (ten personal tables column by column, cited to migrations 001–012), DPA inventory
  D1–D10 with transfers, LIA-1…5, breach runbook with КЗЛД Art. 33 and Art. 34 templates
  (EN + BG skeletons), launch checklist mapped from 09 — all DRAFT pending legal review.
  Export: `core/account-export/` (`account_export_v1`), `pg-account-export.ts` (its table
  set is tested against the erasure plan's), `GET /api/v1/account/export` written but not
  registered (auth, mailer, rate limit); 36 unit tests, 4 integration tests skip. Open:
  controller entity and contact, DB host/region, mail provider, DPF/SCC for Esri,
  OpenFreeMap and Mozilla autopush, signed DPAs, purge periods not yet built, arming the
  retention jobs, erasure grace period, push endpoints unencrypted at rest, no zone-key
  re-seal tool, DPO, export positions E1–E6.*
  *2026-09-25 (wave C) — `GET /api/v1/account/export` registered (keyring required) with C1's Origin hook and a per-account limit of 3/hour (`ACCOUNT_EXPORT_RATE_LIMIT`, not a design number).*
  *2026-12-21 — Settings now offers an explicit account download to signed-in users. The browser requests the private JSON attachment only on click and handles expired sessions, absent exports and quota refusals. English draft copy only. Localization and legal review remain open.*
- [~] **I7 — Erasure drill in staging.** Spec: IP WP7 DoD. Needs: I4.
  *2026-09-25 — tooling built, unticked: `pnpm --filter server run erasure-drill -- --environment=<env> [--audit-backups]` seeds a synthetic `@example.invalid` account across all plan-v3 tables, erases through the production eraser as `fire_watch_app`, verifies zero rows, tombstone, ledger deadline, pseudonymized outbox, plan ⊇ `table_backup_class`, refused writes, optional `fw-personal/` expiry, and writes `docs/drills/records/<ts>-erasure-<env>.md`. Production guard by host/db/bucket markers. Tick when a staging record is committed; blocked on staging (U-10) and migrations 005–014 on Postgres.*
  *2026-09-26 (wave F) — local rehearsal, still unticked. Environment: PostGIS 16-3.4 with migrations 001–015, representative seed, real age 1.2.1, local store. `erasure-drill --audit-backups` passed 18/18 (every seed leg, the write probe, and the audit of two personal artifacts). A restore after the erasure keeps the tombstone final as `fire_watch_app` (23503/23514). Fixed in `pg-erasure-drill.ts`: the seed's `claimed` outbox row had no `claimed_at`, so it failed migration 015's `alert_outbox_claim_has_lease` and the drill could not seed at 015; and the write probe accepted any error, where it now accepts only the trigger's 23503. `server/src/app/drills.integration.test.ts` now runs the drill cores against Postgres (4 tests); see docs/drills/README.md "Local rehearsal". Still needs real staging: a staging database at 015, `DATABASE_URL`, and the R2 bucket for the audit (R2/SigV4 and lifecycle expiry are not exercised locally). Tick when a staging record is committed.*

  *2026-12-21 — Local I7 now includes the approval queue alongside claimed, pending and sent alerts. The post-erasure restore test checks that all three open rows remain cancelled and all four rows remain pseudonymized. The staging rehearsal and remote backup audit remain open.*

## Track J — WP8 ops & monitoring (continuous; hardening Feb–Apr 2027)

- [~] **J1 — Meta-alerts + canaries + queue-age paging (L-8).** Spec: A22. Needs:
  C5, H1.
  *2026-10-30 — all eight meta-alert keys armed, hysteresis 2/2 (thresholds-ops J1, `e34060b`). Left: the off-box canary probe.*

  *2026-09-23 — partial, uncommitted: pure monitors in `core/monitoring/` (outbox queue
  age/depth/claimed/awaiting approval, identity lag via the `clustering_batches` cursor),
  a hysteresis evaluator (2-in-a-row page and clear), a healthchecks `meta-alerts` pager
  (success or `/fail` every cycle, so a dead loop also pages), and a `monitors` worker
  loop every 60 s. Only queue age is armed (600 s, L-8); every other threshold is unarmed.
  The canary is a pure core + port only — it needs an operator channel, and
  `alert_outbox` accepts only user channels. `/api/health/meta` not registered (it reveals
  queue depth). Hysteresis state is in memory; no migration.*
  *2026-10-22 — meta-alert route built (code only, unticked): `GET /api/health/meta` on the worker's internal metrics listener only (`adapters/http/metrics-server.ts`, registered only when a process hands in a verdict, behind the same bearer token as `/metrics`; the public server still 404s it). Verdict from the monitors loop's last run (`core/monitoring/meta-health.ts`, held by `createMonitorHealth` in `app/monitor-wiring.ts`): `200 ok`, `200 starting` (no run yet, never a 500 so a fresh worker cannot fail deploy smoke), `500 paging` (keys + readings), `500 failed` (last cycle threw; no error text in the body), `500 stale` (no run finished for 3 intervals — a code constant, not a design number). Runbooks 01/03 updated. No migration. Still open: the canary adapter — it needs the operator channel through the gateway (`alert_outbox` NOT NULL zone/event FKs and a user-only channel CHECK; the separate operator bot of OPERATIONS §3 rule 3 is unprovisioned) — a founder decision; every threshold but L-8's 600 s; persistent hysteresis.* *2026-10-27 (persistent hysteresis) — built (code only, unticked, 5a9dd9e): migration **036** `meta_alert_states` keeps each meta-alert key's streaks, page and last-advance instant; the monitors cycle reads and writes them under `pg_advisory_xact_lock(7036, 0)` (`pg-meta-alert-state-store.ts`, pure `core/monitoring/meta-alert-memory.ts`). A restart or a standby's takeover resumes a live page instead of reporting all clear for one cycle; a cycle within half an interval of another worker's holds the stored level and counts nothing; streaks older than three intervals restart from zero while a live page is kept. Not account data. Runbook 03 updated. Postgres integration test on colima `fwtest`. Next migration **037**. Still open: the canary adapter (operator channel, founder) and every threshold but L-8's 600 s (founder).*
  *2026-12-24 — Hourly canary built through the operator outbox (migration 064), inert until configured. Open: the operator bot, the `alert-canary` check and a first real send.*
- [~] **J2 — Backup/restore + RTO drill.** Spec: A22. Needs: C6. Simulated VM
  loss recovered within documented RTO; erasure-aware retention. **Done when:**
  drill recorded.
  *2026-09-25 — tooling built, unticked: `pnpm --filter server run restore-drill -- --environment=<env> --manual-step=<id>:<min> … [--main-only | --restore-only]` takes a real backup (no ping, no ledger), restores into a scratch database, verifies migrations, set placement and per-table counts against the snapshot gauges, evaluates RTO vs OPERATIONS §5 (met ≤ 240 min) and writes a drill record. Tick when a full and a `--main-only` run are committed with RTO met; blocked on staging, bucket, age key.*
  *2026-09-26 (wave F) — local rehearsal, still unticked. Environment: the same container, a local store standing in for R2, real age 1.2.1, Postgres tools via `FIRE_WATCH_BACKUP_PG_EXEC="docker exec -i …"`. The full run passed: 8/8, 78 main and 13 personal rows, RTO met. The minutes were invented, so this proves nothing about RTO. The `--main-only` run gave 8/8 with 0 personal rows. The restored scratch database keeps the erasure tombstone, the `erasure_requests` ledger and the triggers and grants. No defects found in the backup/restore path. Covered in `server/src/app/drills.integration.test.ts`. Still needs real staging: the R2 store (https endpoint, SigV4, lifecycle), the host `age` and the age key custody, the `docker compose exec -T` prefix on the VM, an actual VM rebuild timed per runbook 02, and the two committed records.*
- [~] **J3 — Runbooks top-5 incident classes.** Spec: A22; R2 mitigation. Needs:
  season experience from C-track.
  *2026-09-24 — drafted, uncommitted, not ticked: `docs/runbooks/` (README index + five
  pre-season drafts: 01 pipeline stale, 02 VM loss/restore, 03 alert dispatch misfire, 04
  upstream overlay/quota/licence, 05 traffic surge). The classes come from review 04
  RB-1…RB-4, RISKS R1/R2/R4/R5 and review 14. Every step cites a log line, env var or file
  that exists; every missing capability is marked NOT YET BUILT with its task (J5 status
  page, C5 legs, J1 canary and `/api/health/meta`, C6 restore, G6 Esri degrade, B9/J4
  deploy, H5/H6). The one-line pointer from `docs/OPERATIONS.md` was added on 2026-10-13. Cannot be
  ticked: no season experience; revise after season 1 and at each pre-season drill.*
- [~] **J4 — Deploy gates + season regime (L-12).** Spec: A3. Needs: B3.
  8-checkbox deploy gate wired into CI/CD.
  *2026-09-23 — gate built, uncommitted: `infra/deploy-gate/` (register, season,
  checklist, replay evidence; 28 tests), `.github/workflows/deploy.yml`
  (workflow_dispatch → ci via workflow_call → deploy-gate → a deploy step marked
  `DEPLOY_STEP_IS_STUB`, removed by R5-SRE-5 on 2026-11-08), `pnpm run deploy-gate`, GATES L-12 row. A live run today is
  DENIED because S3/S4/S10 are blocked — intended. Open: evening hours unarmed,
  season bounds (Jun 1 – Oct 15 Sofia, inclusive?), box-2 second person for a solo
  founder, severe-event threshold, box 6 wording, boxes 7/8 post-deploy, off-season
  auto-deploy, hotfixes and box 1; no production environment or secrets.*
- [~] **J5 — Status page + DMARC p=reject + defensive domains.** Spec: A22; 13
  §3.6(27). Off-infra status page live before launch.
  *2026-09-25 — tooling built, unticked: `infra/status/` (`pnpm run status`). `probe`: off-infra static status page (BG + EN, UTC, self-stale banner after 45 min) from /healthz, snapshot age, T2 mirror HEAD and freshness, catalog pending founder review and never-send-linted; example cron→Pages workflow at `infra/status/github-workflow.example.yml` (not installed). `email-auth`: SPF/DKIM/DMARC checker asserting `p=reject`, sp, pct=100, SPF -all + lookup limit, alignment. `defensive-domains`: look-alike checklist, registers nothing. 166 tests. Open: product domain, status host (Pages vs OPERATIONS §10.1 R2), repo, second channel, ESP selectors/rua, domains to buy, copy; see `infra/status/README.md`.*

## Track K — WP9 beta & launch (Mar–May 2027)

- [ ] **K1 — Beta cohort + CP2 instrumentation.** Spec: IP WP9; A9 north-star
  metric. Needs: H9, I-track. ≥500 alert-armed users measurable.
  *2026-12-21 — The read-only alert-armed CLI exports a dated K1 snapshot (OPERATIONS §13). Tested on disposable PostGIS with 500 synthetic accounts. The hosted weekly series, recruitment and CP2 evidence remain open.*
- [~] **K2 — 50× load test (L-3).** Spec: A3 baseline definition. Needs: E-track,
  G-track.
  *2026-09-24 — harness built, uncommitted, not ticked (needs staging). `loadtest/`:
  pure A3 baseline ×50 scenario (3,333 req/s snapshot polling, 166.7 req/s client-config,
  25,000 SSE attempts against the 5,000 cap, T2 only in an origin-kill phase), L-3
  thresholds as data with spec sources, verdicts pass / fail / not_measured /
  not_applicable, shardable JSON + Markdown reports, a fetch-based driver and CLI (exit 0
  pass, 1 fail, 2 usage, 3 invalid/incomplete); an in-process smoke against the real health
  server routes, hub cap and demotion controller; 67 tests. Root script `pnpm run loadtest`.
  Needs: staging behind Cloudflare with R2, a measured season-1 baseline (planning-baseline
  runs are rehearsals), generator hosts (per-client stream cap 6 → >833 source IPs or a
  staging-only raise). Open: mean session length (10 min), what "kill the origin" means, T2
  age budget (300 s vs 900 s), generator location, `REVALIDATED` classification, stream
  503s vs 5xx, origin req/s source.*
- [ ] **K3 — Launch checklist.** Spec: GATES §3 incl. L-10/L-11/L-12 (A3). Needs:
  everything. Fire drill executed; legal gate green; Galileo confirmed.
- [ ] **K4 — Public launch (May 2027, pre-season, never during a mega-fire).**
  Spec: L-9. Needs: K1–K3.

---

## Track V2 — v2.0 wave 1 (`V2-FEATURES.md` §5, §7)

> **Frozen 2026-10-30** (`docs/decisions/founder-2026-10-30/round5.md` R5-1, R5-6): nothing here is
> ticked or extended until v1 has run seven days on a host; V2-G* until CP2.

Each item: spec in `V2-FEATURES.md` §3; done when its founder decisions (§7) are recorded, copy
reviewed in both locales, CI-7/12/13/14/18 green.

- [~] **V2-A1 — Playback.** *2026-10-24 — built, unticked (8315aa6). Founder: 21 keys. Gap: only FIRMS detections replay.*
- [~] **V2-A2 — Sensitivity filter.** *2026-10-24 — built, unticked (171cf4c). Founder: presets, copy.*
- [~] **V2-A4 — Estimated fire outlines.** *2026-10-24 — built, unticked (3e985be, migration 032). Founder: parameters, limits, styling, 8 keys, V2-Q1 wording.*
- [~] **V2-B1 — FWI forecast relay.** *2026-10-24 — built, unticked (56c3dcc). Founder: model mix, GWIS credit, 120 lookups/h.*
- [~] **V2-B3 — MeteoAlarm warnings.** *2026-10-24 — built, unticked (56c3dcc). Founder: heat warnings, colours, 13 keys, staleness. Gaps: BG OET codes unverified, Turkey 404, synthetic fixtures, in-memory cache, no map drawing, lazy chunk unbudgeted.*
- [~] **V2-D1 — Export GeoJSON/KML/CSV.** *2026-10-24 — built, unticked (394544b). Founder: V2-Q3, copy keys.*
- [~] **V2-D3 — Measure tool.** *2026-10-24 — built, unticked (171cf4c, f27d290 200 % text fix). Founder: 17 keys.*
- [~] **V2-D4 — Open Graph card.** *2026-10-24 — built, unticked (394544b). Founder: Pages deploy + `FW_SNAPSHOT_URL`, wasm size, Noto licence, copy. Gaps: no ETag / PNG cache, no perimeters on the card.*
- [~] **V2-E2 — Before/after slider.** *2026-10-27 — built, unticked (branch `feat/v2-e2-before-after`). NASA GIBS VIIRS true colour, client-direct, opened on demand from the event page (closed or active event); date rule in `core/before-after.ts`; credit `gibs-short` while open, `gibs` now always on /credits. Founder: client-direct vs proxy (NASA sees IP + area), `gibs` always on /credits, short-credit wording, 18:00 UTC same-day readiness, 16 `beforeAfter.*` keys (bg draft). Gaps: Sentinel-2 skipped, ~375 m only, no cloud detection, no CSP `img-src`, criticalPath +473 B (397 B catalog, ~76 B host button + credit entry).*
- [~] **V2-E3 — CEMS badge.** *2026-10-24 — built, unticked (171cf4c). Founder: match window, retention, poll, credit. Gaps: synthetic EMSR fixture, undocumented API, heuristic e2e wait.*
- [~] **V2-F1 — Natura 2000 proximity.** *2026-10-24 — built, unticked (a12902f). Founder: 10 keys, grid, credit placement, cadence, MK/RS/TR coverage.*
- [~] **V2-F4 — Land cover note.** *2026-10-24 — built, unticked (a12902f). Founder: 165 kB asset unbudgeted, copy.*
- [~] **V2-C5 — Cross-device sync.** *2026-10-27 — built, unticked (a68a757…ccff6bb, migration 034; `account_preferences_v1` behind GET/PUT `/api/v1/account/preferences` with an `If-Match` revision, in erasure and export; lazy web chunk, no new copy keys). Founder: the per-field 3-way merge (the account wins on a first sync), the 4 KiB cap, synced fields (layers, static sources, Natura, theme, language, time window, sound — not filters or camera; zones already live on the account), the `fw:account-hint` boot trigger, 422/428/409 semantics. Gaps: language applies on the next load; a session older than the hint syncs only after a sign-in-page visit; criticalPath +162 B (360,929 B) from chunk-graph exports and 3 problem codes.*
- [~] **V2-G2 — Signed webhooks.** *2026-10-27 — built, unticked (ba78c72…09edebd, migration 035; [WEBHOOKS.md](WEBHOOKS.md)). Founder: `webhook_params_v1` (5 s timeout, 6 attempts, 1 min → 60 min full-jitter backoff, disable after 20 failures, 5 endpoints per account, port 443 only, 300 s replay window, 32-byte secret), 30-day delivery-log retention (unarmed), 10 test pings per account per hour, no rotation overlap, service key `FIRE_WATCH_WEBHOOK_KEY*` provisioning. Closed 2026-10-27: backoff rows paced by the webhook schedule (6e13b98), socket pinned to the checked address + body never read (b4991af). Gaps: no fallback to a second public address within an attempt, DNS resolver untested, ping with an unopenable secret answers 500, no bulk re-encryption, ROPA/breach-runbook rows, no web UI.*

## Track R5 — round-5 role reviews (`reviews/24`–`32`)

Commissioned by the founder on 2026-10-30 (review 24 §6 reverses review 20 §6.5 for this round).
Each row is copied from its review's Appendix A; the spec is the cited E-item, the risks and
gates each review proposes are in that review's Appendix A (b) and land through R5-SYN-1. Order
of work and dates: `reviews/00-summary.md`, round 5, "Consolidated new actions". R5-QA-1,
R5-SRE-1 and the CI half of R5-ARCH-1 are one repair; whichever lands first ticks the others.
`blocked-owner` rows wait on a founder act; `blocked-external` rows wait on an account, a
host or data.
The open programming work across this track and Group FD is ordered in Group ENG below.

### Group R5-ARCH — principal architecture (review 25)

- [ ] **R5-ARCH-1 — GitHub CI green on main and required by branch protection.** Spec: review 25 E-1. Writes: `.github/workflows/ci.yml`, `server/src/db/types.generated.ts`, `docs/TASKS.md` (ticking rule). Done when: the last 3 runs on `main` are green including the PostGIS integration job, and `gh api repos/:o/:r/branches/main/protection` returns the required checks. Est: 4 h. Status: blocked-owner.
- [x] **R5-ARCH-2 — V3 freeze and generated dark-code ledger.** Spec: review 25 E-2. Writes: `docs/DARK-CODE.md`, `scripts/reachability.mjs`, `docs/V3-WORKPLAN.md` (freeze note). Done when: the script lists every module unreachable from `api.ts`/`worker.ts` or flag-gated, each with flag, TASKS row and kill date, and `docs/V3-WORKPLAN.md` states the freeze condition. Est: 4 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — `docs/DARK-CODE.md` lists 29 unreachable and 86 switch-gated modules with switch, TASKS row and kill date, checked by `pnpm run boundaries`. V3-WORKPLAN §2 states what lifts the freeze. First kill-date review: 2027-03-01 ([record](decisions/founder-2026-12-24/architecture.md)).*
- [x] **R5-ARCH-3 — Registry version stamps row semantics, not catalogue size.** Spec: review 25 E-3. Writes: `packages/contracts/src/sources.ts`, `server/db/migrations/060_source_registry_v2.sql` (or a follow-up migration), `server/src/adapters/db/pg-detection-store.integration.test.ts`, a new contract test. Done when: reserving a source leaves the FIRMS row stamp unchanged (test), and the integration test passes on PostGIS in CI. Est: 3 h. 2026-12-21: per-source detection and batch stamps implemented. FIRMS NRT, SP and GEO retain v1. The catalogue and replay pins remain independent. Migration 060 only appends reserved catalogue rows, so no migration or historical rewrite is needed. All 35 tests in three local PostGIS suites passed, including the runtime-role pipeline. Hosted PostGIS passed in run 50696464581.
- [x] **R5-ARCH-4 — ADR-006 plain-TS contracts; wire-document versions move to packages/contracts.** Spec: review 25 E-4. Writes: `docs/decisions/006-contracts.md`, `docs/decisions/README.md`, `docs/decisions/005-frontend-stack.md` (superseded note), `packages/contracts/src/*`, `server/src/core/*` builders, `web/src/core/{passes,lightning,wind,fire-outlines,history-body,pass-swaths}.ts`, `web/src/ui/event/lightning-context-note.tsx`. Done when: `grep -rn "schema_version: [0-9]" web/src` and `!== [0-9]` comparisons return no literals, and bumping any `*_SCHEMA_VERSION` breaks the web typecheck. Est: 10 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — [ADR-006](decisions/006-contracts.md) accepted: plain TypeScript contracts. Wire versions and the shared document shapes live in `packages/contracts`. Bumping any of the 13 versions fails the web typecheck (each one tried). No version literals remain in shipped web code. Test bodies keep theirs, because a fixture is a recorded body. The wire format is unchanged.*
- [x] **R5-ARCH-5 — Reachability gate and no-orphans as error.** Spec: review 25 E-5. Writes: `.dependency-cruiser.cjs`, `scripts/reachability.mjs`, `.github/workflows/ci.yml`. Done when: CI fails on a new `server/src` module unreachable from the prod and CLI roots and absent from `docs/DARK-CODE.md`. Est: 4 h. Status: done. 2026-12-21: the existing CI boundaries step checks 23 server roots and exact exceptions in DARK-CODE.md. Verified failure for an orphan, a disconnected pair imported only by tests and a stale exception.
- [x] **R5-ARCH-6 — Connection and loop budget, single-worker lock.** Spec: review 25 E-6. Writes: `docs/OPERATIONS.md`, `server/src/app/worker.ts`, `server/src/app/*-wiring.ts`, a new `server/src/app/pool-budget.ts`. Done when: OPERATIONS tables every pool with its sum versus `max_connections`, boot fails when the sum exceeds the budget (test), and a second worker process exits on the start lock (integration test). Est: 6 h. Status: done.
  *2026-12-21 — Verified worker exclusion, shared report pool and startup budget against PostGIS. See OPERATIONS §9.2.*
- [ ] **R5-ARCH-7 — Immutable migration numbers, strict order check, lock-class registry.** Spec: review 25 E-7. Writes: `docs/V3-WORKPLAN.md` §3, `server/src/adapters/pg/lock-classes.ts`, `.github/workflows/ci.yml`. Done when: CI runs `dbmate --strict` from the previous tag and flags out-of-order files, and no lock class is computed from a migration number. Est: 4 h. Status: open.
  *2026-12-21 — Registered stable lock classes and added a strict upgrade test to the existing CI integration job. No release tags exist yet. The initial manifest pins the migration tree at 612a980. Verify the first tagged baseline after release (V3-WORKPLAN §3).*
- [x] **R5-ARCH-8 — max-lines rule; split config.ts and pg-clustering-store.ts.** Spec: review 25 E-8. Writes: `eslint.config.js`, `server/src/app/config.ts`, `server/src/app/*-config.ts`, `server/src/adapters/pg/pg-clustering-*.ts`. Done when: lint errors at 900 lines outside the allowlist, and neither file exceeds 500 lines. Est: 8 h. Status: done.
  *2026-12-21 — Configuration readers and clustering SQL, row conversion and transactions split out. ESLint warns above 500 lines and blocks above 900. Existing long suites have individual caps.*
- [x] **R5-ARCH-9 — Six-hour worker soak with connection and overrun metrics.** Spec: review 25 E-9. Writes: `scripts/worker-soak.mjs`, `docs/reviews/25-soak-result.md`. Done when: a 6 h run reports peak connections ≤ budget, zero overlapping runs of locked loops and stable RSS. Est: 5 h. Status: done.
  *2026-12-21 — Build the server, then run `node scripts/worker-soak.mjs` with Docker. The harness provisions disposable PostGIS and serves time-shifted FIRMS samples on loopback. It tracks all seven default loops and reports connection peaks, locked-body overlaps, overruns and RSS every 30 seconds. A short run takes a duration in seconds. The [six-hour run](reviews/25-soak-result.md) passed with 10 of 20 connections, zero locked ingest overlaps, zero overruns and stable hourly RSS medians over the last three hours. Repeat before the first host deployment.*

### Group R5-PROD — product & delivery (review 26)

- [x] **R5-PROD-1 — Written V2/V3 feature freeze, enforced by the claim tool.** Spec: review 26 E-1, E-10. Writes: `docs/V2-FEATURES.md` §7, `docs/V3-FEATURES.md` §7, `docs/V3-WORKPLAN.md` §2 (freeze block, unstarted rows → `frozen`), the start-on-roadmap claim filter. Done when: `scan` on V3-WORKPLAN reports 0 free rows and the freeze block names its lift condition. Est: 1.5 h. Status: blocked-owner. *2026-10-30 — done: freeze blocks in V2 §7, V3 §7 and V3-WORKPLAN §2, with 17 rows set to `frozen`. `scan` reports 0 free rows; no claim-filter change was needed, because the script hands out only `todo` (`docs/decisions/founder-2026-10-30/round5.md` R5-1).*
- [ ] **R5-PROD-2 — Day 0: accounts, host and backfill started.** Spec: review 26 E-2. Writes: `docs/EXTERNAL-ACCOUNTS.md` (DPA/date columns), `docs/data/DATASETS.md` DS-1 "Fetched". Done when: MAP_KEY, VM, R2, healthchecks and mail sender exist; the DS-1 manifest shows ≥ 1 verified chunk; the ЕООД filing date is recorded. Est: 1 h (agent follow-through). Status: blocked-owner.
- [x] **R5-PROD-3 — CP1 missed-report and CP1′ protocol.** Spec: review 26 E-3. Writes: `docs/reports/2026-10-31-cp1.md`, `docs/reports/cp1-prime-protocol.md`, `docs/GATES.md` §4 (link + CP1′ date). Done when: both files are committed, GATES §4 links them, and the protocol names its seasons and excludes the 2025 test season unless Q3 says otherwise. Est: 3 h. Status: open. *2026-10-30 — done: `docs/reports/cp1-2026-10-31.md` and `docs/reports/cp1-prime-protocol.md`, linked from GATES §4 CP1′. 2025 is excluded (R5-2).*
- [x] **R5-PROD-4 — Weekly founder decision batches.** Spec: review 26 E-4, §5.3. Writes: `docs/decisions/batches/README.md`, `docs/decisions/batches/2026-11-02.md`, `docs/TASKS.md` §1 (pointer). Done when: batch 1 holds the six past-due §1 items and this review's Q1–Q7 in the §5.3 row format, and each answered row is reflected back in TASKS §1. Est: 2 h. Status: done 2026-12-21. Batch 1 reconciled with §1. Q4 remains open.
- [x] **R5-PROD-5 — Three-number release signal with remote CI state.** Spec: review 26 E-5, E-9. Writes: the release-progress script and block in `docs/TASKS.md` lines 10–120. Done when: the block shows built / proven-on-host / founder-accepted, off-release hours for V2/V3, the last `main` CI run id and conclusion, and generated backlog counts; `[~]` marks built-unticked rows. Est: 4 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — The summary above is generated by `pnpm progress` from the ledger, the source registers and the last completed CI run on `main` (`--write` refreshes it). Host proof and acceptance are counted only from dated evidence. `[~]` marks rows whose code landed.*
- [ ] **R5-PROD-6 — K1 long poles: I2 zones, sign-up UI, PWA shell, mail sender on host.** Spec: review 26 E-6. Writes: per TASKS I2, I-track sign-up, F-track PWA rows. Done when: a test user on the host can store a zone and receive a test alert by mail, by 28 Feb 2027. Est: 60 h. Status: blocked-external.
- [~] **R5-PROD-7 — Beta recruitment plan.** Spec: review 26 E-6, §5.5. Writes: `docs/BETA-PLAN.md`. Done when: channels, consent text, a weekly target curve to 500 and the Q5 partial-miss rule are written and founder-signed. Est: 2 h + 4 fh. Status: blocked-external.
  *2026-12-24 — [BETA-PLAN.md](BETA-PLAN.md) adopted (GV-11). Open: counsel on the consent text.*
- [ ] **R5-PROD-8 — WP10 restart: funding target and outreach log.** Spec: review 26 E-7. Writes: `docs/TASKS.md` §1 (Eurostars outcome), WP10 log. Done when: the Eurostars outcome is recorded, a 2027 application is named with a date, and ≥ 3 interviews plus 2 partner calls are logged by 31 Jan 2027. Est: 1 h + 10 fh. Status: blocked-owner.
  *2026-12-24 — 2027 target: CASSINI Challenges, submission by 2027-04-16 (GV-3). Open: interviews and partner calls.*
- [x] **R5-PROD-9 — README Status reflects reality.** Spec: review 26 E-8. Writes: `README.md`. Done when: Status says built / not deployed / season not recorded / May 2027 under re-plan and links GATES §4. Est: 0.3 h. Status: done.

### Group R5-SRE — SRE & platform (review 27)

- [x] **R5-SRE-1 — Restore CI green on main.** Spec: review 27 E-1. Writes: `server/src/**/*.integration.test.ts`, `server/src/db/types.generated.ts`. Done when: a push run on `main` is green in all jobs and its run id is recorded in WORKLOG. Est: 1.5 h. Status: done. All five jobs passed on 0414339 in [push run 50726151232](https://github.com/IvanBBaev/fire-watch/actions/runs/50726151232).
- [ ] **R5-SRE-2 — One definition of green (verify:full, nightly CI, failure route).** Spec: review 27 E-2. Writes: `package.json`, `.github/workflows/ci.yml`, `README.md`. Done when: `pnpm verify:full` runs integration and the codegen drift check locally; `ci.yml` has a `schedule:` trigger; a deliberately failing scheduled run reaches the founder. Est: 2 h. Status: open
  *2026-12-21 — Added local `pnpm verify:full` with mandatory Docker, no skipped integration tests and a read-only generated type comparison on fresh PostGIS. Nightly scheduling and failure notification routing remain open.*
  *2026-12-23 — `ci.yml` runs daily at 05:00 UTC and `nightly-failure.yml` opens or updates one issue assigned to the owner. Open: a deliberately failing scheduled run that reaches the founder.*
- [ ] **R5-SRE-3 — Protect main with a ruleset.** Spec: review 27 E-3. Writes: `docs/OPERATIONS.md` §9.3 (ruleset recorded). Done when: `gh api repos/IvanBBaev/fire-watch/rulesets` lists a ruleset that blocks force-push and deletion on `main`. Est: 0.5 h. Status: blocked-owner
- [x] **R5-SRE-4 — Pin the CI runner image label.** Spec: review 27 E-4. Writes: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`. Done when: no workflow uses `ubuntu-latest` and a green run shows the pinned label. Est: 0.3 h. Status: done.
  *2026-12-23 — Every job is pinned to `ubuntu-26.04`. Run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733) passed on it.*
- [x] **R5-SRE-5 — Build the deploy path and rehearse it on a local Debian 12 VM.** Spec: review 27 E-5. Writes: `Dockerfile`, `infra/compose.yaml`, `infra/deploy.sh`, `infra/proxy/`, `.github/workflows/deploy.yml`, `infra/README.md`. Done when: `DEPLOY_STEP_IS_STUB` is gone; a local VM booted from the rendered user_data runs `deploy.sh <sha>`, passes the smoke, writes `last_good`, and a forced bad deploy rolls back; transcript committed. Est: 12 h. Status: done 2026-11-08
  *2026-11-08 — done, with one stated deviation. Built: `Dockerfile` (+ `.dockerignore`), `infra/compose.yaml` (postgres, `migrate` one-shot, worker, api, nginx proxy, alloy), `infra/deploy.sh` (shipped in the image as `/app/stack/deploy.sh`, started by the `fw-deploy` trampoline from `cloud-init.yaml`; migrate → worker → api → smoke → `last_good` + `fire_watch_deploy.prom` + heartbeat; a failed smoke redeploys `last_good` with that release's own script), `server/src/app/migrate-cli.ts` (dbmate under a Postgres advisory lock), `server/src/app/deploy-smoke-cli.ts`, `infra/proxy/nginx.conf`; `deploy.yml` jobs `image` → `host` → `web` (the `web` job admits the T2 snapshot origin into `_headers` and the OG Function — the R5-SEC-2 input above). `DEPLOY_STEP_IS_STUB` is gone. Rehearsal transcript: `infra/rehearsal/README.md` — Debian 12 arm64 VM (Lima): first deploy with a bad `DATABASE_URL` fails without rollback, good deploy passes the smoke and writes `last_good`, a forced bad smoke rolls back to `last_good` (`rollback="1"` in the metric). Deviation: the VM booted Lima's cloud-init and `infra/cloud-init.yaml` was applied on top (minus the sshd lock-down that would lock Lima out), not booted from the rendered user_data — `render.test.ts` covers the rendered payload; a true user_data boot, amd64 and the GHCR pull wait for the first host (B9). Finding: on a starved host one smoke `exec` took ~2 min, so every attempt is now bounded by `timeout`.*
  *2026-11-07 — input from R5-SEC-2: the Pages deploy must append the `static_snapshot_url` origin to the web CSP (`admitOrigins`, `web/src/edge/security-headers.ts`) before publishing `_headers`, otherwise the browser blocks the T2 fallback; see the R5-SEC-2 note and OPERATIONS §9.3 rule 7.*
- [ ] **R5-SRE-6 — Register wave-0 accounts and the production Environment.** Spec: review 27 E-6. Writes: `docs/EXTERNAL-ACCOUNTS.md` (status/date column). Done when: rows 1–10 carry a registration date; `gh api …/environments` lists `production`. Est: 0.5 h (+5 founder-h). Status: blocked-owner
- [ ] **R5-SRE-7 — Prove restore on real R2 with a throwaway drill VM.** Spec: review 27 E-7. Writes: `infra/provision.sh`, `infra/cloud-init.yaml`, `docs/OPERATIONS.md` §8.1/U-10, `docs/drills/README.md`, `docs/GATES.md` L-12/L-17, `docs/drills/records/`. Done when: `--restore-from` no longer exits 64; two records (full, `--main-only`) with RTO met are committed. Est: 4 h (+3 founder-h). Status: blocked-external
  *2026-12-25 — `provision.sh --restore-from` restores into a verified scratch database over SSH; the read credential stays with the operator. The on-box stub is gone and OPERATIONS §8.1 lists the token. Tested against stand-ins. Open: the two drill records, which need a host and R2.*
- [ ] **R5-SRE-8 — Every worker loop observable; meta-alerts armed.** Spec: review 27 E-8. Writes: `server/src/app/worker.ts`, `server/src/core/monitoring/meta-alert-params.ts`, `infra/metrics/rules/loops.yaml`. Done when: every `runRepeatedly` loop exports `fw_loop_last_success_timestamp`; one rule pages on the four critical loops; the worker refuses production start without a heartbeat URL (unit test); 8/8 meta-alert keys armed with founder-signed values. Est: 5 h (+1 founder-h). Status: blocked-owner
  *2026-10-30 — the eight keys are armed (thresholds-ops J1).*
  *2026-12-21 — Added per-loop success, start and cadence metrics, the four-loop stall rule and mandatory production worker heartbeat. Off-box canary deployment and founder sign-off on provisional J1 values remain open.*
- [~] **R5-SRE-9 — 4 GB memory budget and 24 h soak.** Spec: review 27 E-9. Writes: `docs/OPERATIONS.md` §9, `infra/cloud-init.yaml`, `infra/compose.yaml`, a pool-sum unit test. Done when: the budget table is in §9; a test fails if the summed pool maxima exceed `max_connections`; a dated 24 h soak table (RSS, loop-lag p99, pool wait) is committed. Est: 5 h. Status: open
  *2026-12-24 — `scripts/worker-soak.mjs` now measures pool wait and heap. A laptop run at e5fc7bc ended after 9 h 18 min when Docker Desktop was shut down, so it does not count (OPERATIONS §9.2). The 24 h run moves to the rehearsal host (OPS-12). Status: blocked-external (host).*
  *2026-12-21 — OPERATIONS §9.2 and Compose set the memory, heap and connection budgets with regression checks. The 24 h all-loop rehearsal with replay and pool wait measurements remains open.*
- [x] **R5-SRE-10 — One backup implementation.** Spec: review 27 E-10. Writes: `infra/cloud-init.yaml`, `infra/backup/README.md`, `packages/contracts/src/freshness.ts`. Done when: cloud-init contains no `fw-backup` or rclone; the deploy path installs the Node timer; `wal-archive` is not in `HEARTBEAT_JOB_IDS`. Est: 3 h. Status: done
- [x] **R5-SRE-11 — WAL archiving to R2 before the first stored watch zone.** Spec: review 27 E-11. Writes: `infra/backup/`, `docs/OPERATIONS.md` §5. Done when: an integration test restores to a point in time within 15 min of a write. Est: 8 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — WAL archive, weekly base backup and point-in-time restore built ([record](decisions/founder-2026-12-24/operations.md)). The PITR integration test passes on real Postgres with stand-ins for R2 and `age`. Off until R2 exists. The production API refuses zones while it is off.*
- [ ] **R5-SRE-12 — Asset manifest, reproducible tiles, second copy.** Spec: review 27 E-12. Writes: `infra/tiles/manifest.json`, `infra/tiles/build.sh`, `infra/tiles/README.md`. Done when: a rebuild in a fresh directory matches the committed sha256 manifest; tiles, DEM and `data/` have a second copy on R2. Est: 3 h (+0.5 founder-h). Status: blocked-external
  *2026-12-21 — Added local asset inventory and offline vector rebuild from pinned extracts. A synthetic PMTiles archive reproduces in a fresh directory. Still needed: the actual extracts, deployed tree, DEM and data caches for the release manifest, independent rebuild and R2 copy.*
- [~] **R5-SRE-13 — Season on-call runbook for a solo operator.** Spec: review 27 E-13. Writes: `docs/runbooks/00-season-on-call.md`, `docs/GATES.md` L-12. Done when: the runbook names the paging hours, escalation, second person and degraded posture, and L-12 box 2 is satisfiable by one person. Est: 3 h (+4 founder-h). Status: blocked-owner
  *2026-12-24 — Runbook 00 written ([record](decisions/founder-2026-12-24/operations.md)). GV-5 settles L-12 box 2. Open: name the second person and rehearse the forced command.*
- [x] **R5-SRE-14 — Cost ceiling and gate wording hygiene.** Spec: review 27 E-14. Writes: `docs/ANALYSIS.md`, `docs/EXTERNAL-ACCOUNTS.md`, `docs/RISKS.md`, `docs/GATES.md`. Done when: one ceiling is quoted identically in three places; L-17 carries no past date. Est: 1 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — Fixed infrastructure is capped at €25 a month in all three files. L-17 is re-dated (GV-9).*

### Group R5-SEC — security & privacy (review 28)

- [ ] **R5-SEC-1 — Repository security controls and gitleaks.** Spec: review 28 E-1. Writes: `.github/workflows/ci.yml`, `.gitleaks.toml`, `SECURITY.md`. Done when: `gh api repos/IvanBBaev/fire-watch` shows secret scanning and push protection `enabled`, `branches/main/protection` returns 200 with required checks, and a seeded fake key in a test branch fails the gitleaks job. Est: 1.8 h. Status: blocked-owner.
  *2026-12-24 — `.gitleaks.toml`, `SECURITY.md` and a full-history scan in the `Supply chain` job are written. 419 commits hold no real key. Seeded keys failed the scan in a local repository. On 2026-12-25 a seeded key on a GitHub test branch failed the job too (run [51844749038](https://github.com/IvanBBaev/fire-watch/actions/runs/51844749038)). Open: the owner turns on secret scanning, push protection, private vulnerability reporting and branch protection.*
- [x] **R5-SEC-2 — CSP and security headers for web and API.** Spec: review 28 E-2. Writes: `web/public/_headers`, `server/src/adapters/http/security-headers.ts`, e2e CSP check. Done when: every CI-18 route serves CSP, HSTS, Referrer-Policy and frame-ancestors with zero CSP violations in e2e, and B3 is re-ticked against it. Est: 4 h. Status: done.
  *2026-11-07 — done. Web: `web/public/_headers` (Pages, static assets) and `web/src/edge/security-headers.ts` (one source: `WEB_SECURITY_HEADERS`, `withSecurityHeaders`, `admitOrigins`, `parseHeadersFile`; the unit test holds the file and the module equal) — CSP `default-src 'self'`, `img-src`/`connect-src` admit only the basemap and GIBS origins plus `blob:`/`data:` for images, `worker-src 'self'`, `style-src 'self'`, `frame-ancestors 'self'`, `base-uri 'none'`, `object-src 'none'`; HSTS one year with subdomains; `Referrer-Policy: strict-origin-when-cross-origin`; `Permissions-Policy: geolocation=(self)`; `X-Content-Type-Options: nosniff`. The event-shell Function sets the same headers in code (`og/og-handlers.ts`) since `_headers` does not cover Functions. The T2 mirror host (`static_snapshot_url`) is not in the source policy: the deploy appends it with `admitOrigins` — a deploy-time step for R5-SRE-5. API: `server/src/adapters/http/security-headers.ts` (`default-src 'none'; frame-ancestors 'none'`, HSTS, Referrer-Policy, nosniff) on every public answer through an `onSend` hook plus the `frameworkErrors` path, which skips hooks; the bearer-protected metrics listener is out of scope. E2E: `web/e2e/security-headers.e2e.ts` — the built `_headers` parses to the module's policy, and the harness origin serves the build under it (opt-in `securityHeaders`; the a11y suite does not opt in because it injects a `<style>`), sweeping all eleven CI-18 surfaces (`web/e2e/harness/route-surfaces.ts`, shared with the a11y sweep) with the real map loading from the admitted stand-in basemap, an empty console-error allowlist and zero `securitypolicyviolation` events. B3 re-ticked above.*
- [x] **R5-SEC-3 — Per-IP and global magic-link mail budgets.** Spec: review 28 E-3. Writes: `server/src/core/auth/auth-policy.ts`, `server/src/adapters/http/auth-route.ts`, tests. Done when: the 11th link request from one IP in an hour and the (N+1)th globally return 202 and send no mail, with a test for each and a meta-alert at 50%. Est: 3 h. Status: blocked-owner. *2026-11-07 — done: `core/auth/auth-mail-budget.ts` (10/h per client, IPv6 by /64; 200/h global, a per-client refusal not charged globally), checked in the link route before the flow, which answers `202` either way. Gauge `fw_auth_mail_window_used_ratio` and counter `fw_auth_mail_suppressed_total{reason}`; rules `AuthMailBudgetHalf` (≥ 0.5) and `AuthMailBudgetExhausted` in `infra/metrics/rules/auth.yaml`. Numbers recorded as provisional in `thresholds-ops.md` SEC-3.*
- [~] **R5-SEC-4 — Arm retention and truncate staff audit IPs.** Spec: review 28 E-4. Writes: `server/src/core/erasure/purge-plan.ts`, migration 037+, tests. Done when: `planPurge` reports every target `armed: true` and a staff-audit IP older than 90 days is nulled in an integration test. Est: 2 h. Status: blocked-external (counsel on the erasure ledger; the rest is done and green in CI).
  *2026-12-24 — The daily purge nulls staff-audit addresses at 90 days and deletes the rows at 24 months (migration 063) ([record](decisions/founder-2026-12-24/security.md)). The erasure ledger stays unarmed until counsel answers, so not every target is armed.*
- [~] **R5-SEC-5 — Two-person rule bound to distinct people.** Spec: review 28 E-5. Writes: `server/src/core/staff/staff-policy.ts`, tests, OPERATIONS. Done when: approval by a member created by the creator, or created less than 7 days ago, is refused in tests, and single-operator mode is documented. Est: 3 h. Status: open.
  *2026-12-24 — The rules, the admission record (migration 063) and single-operator mode are built and tested ([record](decisions/founder-2026-12-24/security.md), OPERATIONS §8.4). Open: no approval surface exists yet, and the one that is built must call them.*
  *2026-12-25 — Registration excludes every staff key, and a second member without an actor is refused. Open: the approval surface.*
- [x] **R5-SEC-6 — Out-of-band first 2FA enrollment.** Spec: review 28 E-6. Writes: `server/src/core/staff/staff-session-policy.ts`, `staff-session-route.ts`, tests. Done when: a pending session without an enrollment code cannot enroll a first factor (test). Est: 2.5 h. Status: done. 2026-12-21: migration 062 and the unregistered staff routes require an admin-issued, single-use 24-hour code for first WebAuthn or TOTP enrollment. First-admin provisioning stays outside the web routes under I1.
- [~] **R5-SEC-7 — Edge-only origin verified at deploy.** Spec: review 28 E-7. Writes: deploy smoke, `server/src/app/config.ts`. Done when: a direct-to-origin request in the deploy smoke is refused, or the header is ignored outside the configured CIDRs (test). Est: 2 h. Status: blocked-external.
  *2026-12-24 — The API trusts the client-IP header only from configured peers, and nginx passes it only from Cloudflare ranges. Open: the direct-to-origin smoke on the first host.*
- [x] **R5-SEC-8 — GIBS proxy and third-party disclosure.** Spec: review 28 E-8. Writes: `server/src/adapters/http/gibs-route.ts`, `web/src/core/before-after.ts`, privacy notice. Done when: the web makes no request to `gibs.earthdata.nasa.gov` (e2e network assertion). Est: 3 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — GIBS tiles are relayed by the API and the host left the CSP ([record](decisions/founder-2026-12-24/security.md)). One real tile was fetched through the client. The privacy text waits for counsel with the rest of the notice.*
- [x] **R5-SEC-9 — Staff off-boarding erasure.** Spec: review 28 E-10. Writes: `server/src/core/erasure/erasure-plan.ts`, runbook 06. Done when: `erasure_plan_v9` removes factors, codes and sessions of an off-boarded member, as an integration test. Est: 2 h. Done 2026-12-21 — Staff access records, including revoked sessions, are erased under the member lock. Account erasure remains separate. Audit IP retention is tracked by R5-SEC-4.
- [x] **R5-SEC-10 — Self-address webhook deny list and stale comments.** Spec: review 28 E-11, E-12. Writes: `server/src/core/webhooks/webhook-url.ts`, `server/src/core/auth/auth-policy.ts`. Done when: a webhook resolving to a configured self address is refused (test), and both comments match the code. Est: 1.3 h. Done 2026-12-21 — Registration, test pings and delivery check configured self addresses, including equivalent IPv6 forms.

### Group R5-QA — QA & test engineering (review 29)

- [x] **R5-QA-1 — Restore green CI on main.** Spec: review 29 E-1. Writes: `server/src/adapters/db/pg-detection-store.integration.test.ts`, `server/src/db/types.generated.ts`. Done when: a CI run on the pushed `main` SHA is green in all five jobs, and the test asserts against `SOURCE_REGISTRY_VERSION`. Est: 0.5 h. Status: done. All five jobs passed on 0414339 in run 50726151232. R5-ARCH-3 supersedes the catalogue-wide detection assertion. The schema suite still exercises `SOURCE_REGISTRY_VERSION`, while the detection store checks `DETECTION_SOURCE_VERSION` for the polled source.
- [ ] **R5-QA-2 — Rule 8, branch protection and verify:full.** Spec: review 29 E-2. Writes: `docs/TASKS.md` §0, `package.json`, the GitHub branch protection settings. Done when: rule 8 is in TASKS §0; `gh api repos/:o/:r/branches/main/protection` returns the five required checks; `pnpm verify:full` exists and runs the full integration project. Est: 2 h. Status: blocked-owner. *2026-10-30 — the rule-8 half is done (§0 rule 8, GP-3). Branch protection waits on the owner's run of the command in `docs/ENGINEERING-PRACTICE.md`. `verify:full` is still open.*
- [x] **R5-QA-3 — Independent CI gate steps.** Spec: review 29 E-3. Writes: `.github/workflows/ci.yml`. Done when: a deliberate test failure plus a codegen drift on a scratch branch shows both failures in one run. Est: 0.5 h. Status: done.
  *2026-12-25 — Run [51844749038](https://github.com/IvanBBaev/fire-watch/actions/runs/51844749038) on a scratch branch showed a failing test, codegen drift and a seeded key together, and the step after the failed test still ran. The first attempt found that a new test in `scripts/` was never run; the unit project now matches them by pattern.*
  *2026-12-23 — Gate steps in `verify`, `integration` and `supply-chain` no longer stop at the first failure. Open: the scratch-branch run showing two failures at once.*
- [x] **R5-QA-4 — Real-Postgres tests for the uncovered adapters.** Spec: review 29 E-4. Writes: `server/src/adapters/db/pg-auth.integration.test.ts`, plus siblings for webhook-store reads, erasure-purge, alert-decision-log, staff-store and zone-creation; a sibling-presence check with an allowlist. Done when: the concurrent magic-link consume test passes on PostGIS with exactly one winner; the allowlist of `pg-*` without an integration test is ≤ 8 and shrinking; superseded SQL-string assertions are removed. Est: 10 h. Done 2026-12-20. pg-auth covers concurrent consumption, session expiry and revocation, supersession, and identity after erasure on PostGIS. Webhook owner reads now check exact fields and account isolation across rotation. Retention tests verify planning preserves rows, two bounded batches drain overdue links, and the cutoff is exclusive. Decision history now covers ordered, isolated replay and failed batches. Zone creation checks atomic seeding and rollback on a rejected decision. Staff, sessions and incident log now run as fire_watch_app with audit rollback and challenge clearing checks. Role replacement and incident revisions now serialize under existing runtime grants. Watch-zone reads, key rotation and the migration lock have dedicated PostGIS suites. The unit gate rejects missing suites and stale exceptions, with eight adapters remaining on the allowlist.
- [x] **R5-QA-5 — Fake-origin contract test.** Spec: review 29 E-5. Writes: `server/src/app/api.integration.test.ts`, `web/e2e/harness/origin.contract.test.ts`. Done when: changing a header or body shape in the real API fails the contract test. Est: 4 h. Done 2026-12-20. The real API and fake origin share a polling contract for client configuration, snapshots, conditional reads, freshness and the disabled stream. Verified that changing the API cache header or renaming the polling interval breaks the journey.
- [x] **R5-QA-6 — Property tests for clustering and alert decisions.** Spec: review 29 E-6. Writes: `server/src/core/clustering/merge-rule.property.test.ts`, `server/src/core/alerts/decision.property.test.ts`. Done when: order-independence, idempotence and no-downgrade properties run at ≥ 200 cases each in the unit project. Est: 4 h. Done 2026-12-20. Each property runs 250 cases against the clustering engine or alert decision function.
- [x] **R5-QA-7 — Fixture provenance field.** Spec: review 29 E-7. Writes: `server/fixtures/*/manifest.json`, the manifest schema, `docs/GATES.md` §1.1. Done when: every manifest declares `provenance`, CI rejects one without it, and §1.1 reports counts per class. Est: 3 h. Done 2026-12-20. The loader requires provenance and its test checks the register counts. S3 remains an explicit gap in CI-1.
- [x] **R5-QA-8 — Gate-measurability matrix and shadow date.** Spec: review 29 E-8. Writes: `docs/GATES.md` (new §3.1), §4 CP1. Done when: every L-n has a class, data source, earliest date and owner; CP1 is re-dated; the shadow start date is recorded. Est: 3 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — GATES §3.1 classifies every gate. CP1′ is 2027-01-15 and the shadow starts by 2027-02-01 (GV-4, GV-8) ([record](decisions/founder-2026-12-24/governance.md)).*
- [x] **R5-QA-9 — Flake register and quarantine rule.** Spec: review 29 E-9. Writes: `docs/OPERATIONS.md`, `vitest.config.ts`. Done when: the register lists every flake in WORKLOG since 2026-09-01 with a status, unit timeouts use one load-margin helper, and the quarantine rule is written. Est: 2 h. Done 2026-12-20. OPERATIONS §12 tracks intermittent failures and the 14-day quarantine limit. The unit runner and extended test deadlines use FIRE_WATCH_UNIT_LOAD_MARGIN.

### Group R5-DATA — fire data science (review 30)

- [ ] **R5-DATA-1 — FIRMS MAP_KEY and DS-1 fetched on a laptop.** Spec: review 30 E-1. Writes: `docs/data/DATASETS.md` (DS-1 fields), `docs/EXTERNAL-ACCOUNTS.md` (row 4 status). Done when: `firms_sp_backfill_2020_2025_v1 --check` passes and the DS-1 row counts per source and season plus the hash are recorded. Est: 3 h. Status: blocked-owner.
- [x] **R5-DATA-2 — DS-3 EFFIS burned-area plan in code and fetched.** Spec: review 30 E-2. Writes: `server/src/core/fit/` (plan config), `docs/data/DATASETS.md` (DS-3). Done when: a versioned plan with a digest fetches 2020–2025 perimeters and `--check` passes, with the EFFIS mapping floor recorded. Est: 6 h. Status: done 2026-12-21. Six layers checked offline (DS-3).
- [x] **R5-DATA-3 — CP1 report recording the miss, and the CP1′ spec.** Spec: review 30 E-3. Writes: `docs/reports/cp1-2026-10-31.md`, `docs/GATES.md` (CP1′ row). Done when: the report lists every CP1 criterion with evidence or "missed", and CP1′ has a date, a metric and a dataset. Est: 2 h. Status: open. *2026-10-30 — done with R5-PROD-3. CP1′ has a date (18 Dec or 15 Jan, by trigger), a metric (shadow-PCR graded, PLB live only) and a dataset (DS-1 2024 + DS-3).*
- [x] **R5-DATA-4 — D7 grid re-cut for the 2027 constellation.** Spec: review 30 E-4. Writes: `server/src/core/fit/fit-params.ts`, `server/src/core/fit/fit-report.ts`. Done when: `clustering_fit_grid_v2` sweeps VIIRS ε × T_LINK × active window with MODIS ε fixed, and a FIT_DECISIONS entry records the change. Est: 3 h. Done 2026-12-21. The 105 cells per season keep the MODIS footprint rule and vary VIIRS radius, link horizon and eviction window independently. Synthetic replay only. The real fit still requires checked datasets.
- [x] **R5-DATA-5 — Bottom-stratum power analysis before the fit.** Spec: review 30 E-5. Writes: `server/src/core/fit/` (power report), `docs/GATES.md` §2. Done when: n per stratum per season and the Wilson bound are reported from DS-3, and the founder has chosen the gated stratum before any recall is computed. Est: 4 h. Status: done 2026-12-21. The founder rule selects 10–50 ha from 1,669 fit-season perimeters (GATES §2).
  *2026-10-30 — the stratum rule is fixed (data-policy R5-DATA-5). The report code is FD-3.*
- [ ] **R5-DATA-6 — D7 run, score v1 fit, p_det and FER replay.** Spec: review 30 E-6. Writes: `server/src/core/clustering/clustering-params.ts`, `server/src/core/scoring/score-params.ts`, `server/src/core/config/lifecycle-params.ts` (candidates, `active: false`). Done when: the fit report shows a plateau or "no candidate", and `score_params_v1` and `lifecycle_params_v2` candidates exist with digests. Est: 24 h. Status: blocked-external.
- [ ] **R5-DATA-7 — L-13 calibration on 2024 and test on 2025.** Spec: review 30 E-7. Writes: `server/src/core/scoring/score-params.ts`, `docs/data/DATASETS.md`. Done when: ECE ≤ 0.07, Confirmed ≥ 0.90 and Likely ≥ 0.60 on the 2025 test season, logged once in the ledger. Est: 8 h. Status: blocked-external.
- [ ] **R5-DATA-8 — Estimated-outline validation against EFFIS.** Spec: review 30 E-8. Writes: `server/src/core/outlines/` (validation CLI), `server/src/core/config/fire-outline.ts`. Done when: the IoU and area-ratio distribution by size and scan angle for 2024 ≥ 50 ha is published, and the help text cites the measured bias. Est: 8 h. Status: blocked-external.
- [x] **R5-DATA-9 — FireSat attach-only, and the comment corrected.** Spec: review 30 E-9. Writes: `packages/contracts/src/sources.ts`, `server/src/adapters/firesat/firesat-format.ts`. Done when: `efa:firesat.attachOnly === true` under `source_registry_v3`, the tests are green, and "as D7 did" is corrected. Est: 1.5 h. Done 2026-12-21 — Migration 061 projects the reserved row policy. Replay pins use v3. Detection stamps and live sets are unchanged.
- [ ] **R5-DATA-10 — Agricultural-burn label v1.** Spec: review 30 E-10. Writes: `server/src/core/scoring/` (agri feature), its config. Done when: label precision measured on 2024 is reported per country (BG/RO/GR/MK), with label-only behaviour. Est: 12 h. Status: blocked-external.
- [ ] **R5-DATA-11 — Persistence hot-source mask from SP seasons.** Spec: review 30 E-11. Writes: `server/src/core/config/static-source-policy.ts`, `docs/data/DATASETS.md` (DS-5). Done when: the mask is derived from DS-1 and a diff against OSM lists the persistent sources OSM misses. Est: 6 h. Status: blocked-external.
- [ ] **R5-DATA-12 — L-14 stand-in recorded, plus the DS-4 LSA-502 2025 sample.** Spec: review 30 E-12. Writes: `docs/GATES.md` (L-14), `docs/data/DATASETS.md` (DS-4). Done when: the L-14 report states the NOAA-20 assumption, and a 2025 LSA-502 sample is `--check`ed. Est: 5 h. Status: blocked-external.
  *2026-12-24 — GATES L-14 requires the NOAA-20 assumption and the replay report now states it (GV-10). Open: the LSA-502 sample.*
- [x] **R5-DATA-13 — Record drift fixes and the keyless retired-source test.** Spec: review 30 E-13. Writes: `docs/data/DATASETS.md`, `server/src/adapters/firms/firms-keyless-client.test.ts`. Done when: the DS-2 identity names `effis_layers_v3` and `source_registry_v2`, and a test proves no retired source is fetched. Est: 1.5 h. Status: done. 2026-12-21: DS-2 records the current v3 catalogue and its unchanged v2 poll set. The keyless adapter rejects inactive sources before fetching.
- [ ] **R5-DATA-14 — 2026 recovery: SP, ERA5 and the CLM archive.** Spec: review 30 E-14. Writes: `docs/data/DATASETS.md` (DS-1 2026 extension, new ERA5 row). Done when: the 2026 SP rows and ERA5 overpass fields are fetched and `--check`ed. Est: 8 h. Status: blocked-external.

### Group R5-UX — frontend, UX & accessibility (review 31)

- [x] **R5-UX-1 — Persistent replay indicator and one time per map.** Spec: review 31 E-1. Writes: `web/src/ui/playback-panel.tsx`, `web/src/ui/map-pane.tsx`, `web/src/ui/layers-panel.tsx`, catalogs, `web/e2e/playback.e2e.ts`. Done when: with a replay loaded and the panel closed, a "Replaying" strip and `aria-pressed="true"` are present, outlines are hidden, and an e2e asserts both. Est: 3 h. Done 2026-12-21 — The strip distinguishes the map cursor from the list snapshot. The feed and its freshness banner remain live. Closing the panel preserves replay and exiting restores the selected live overlays.
- [x] **R5-UX-2 — Bound the client-config wait.** Spec: review 31 E-2. Writes: `web/src/core/feed/client-config.ts`, `web/src/boot.ts`, one e2e. Done when: an e2e that stalls `/api/v1/client-config` sees the map render within the normal map-ready budget. Est: 1 h. Done 2026-12-21 — Boot falls back after 1.5 s, including a stalled JSON body. The browser test checks the 4G deadline and a single warning.
- [x] **R5-UX-3 — criticalPath back under budget.** Spec: review 31 E-3. Writes: `web/src/ui/layers-panel.tsx` (split), credits module, `web/budgets/ci-12.budget.ts`. Done when: `KNOWN_OVER_BUDGET` is empty and CI-12 passes. Est: 3 h. 2026-12-21 — The Layers toggle stays in the entry and the panel loads on first open. CI-12 passed at 357,319 B gzip against 358,400 B, with no exceptions.
- [x] **R5-UX-4 — Axe and CI-18 sweep over the open Layers and Playback panels.** Spec: review 31 E-4. Writes: `web/e2e/a11y.e2e.ts`, fixes in `web/src/ui/`. Done when: both panels are opened on all four legs with zero serious or critical findings. Est: 2 h. Done 2026-12-21 — Both panels run through CI-18 and axe on all four legs. Panel text inherits body size and credit and warning links have full tap targets.
- [x] **R5-UX-5 — Event sections isolated per chunk, "where" after the timeline.** Spec: review 31 E-5. Writes: `web/src/ui/event/event-details.tsx`, `web/src/ui/event/sections/registry.ts`, the where section's slot. Done when: a test with one rejecting section import still renders the others, and "where" is the first section. Est: 2 h. Done 2026-12-21 — Slot 050 follows the timeline. Successful imports survive a failed sibling and only missing sections retry on navigation.
- [x] **R5-UX-6 — Launch defaults and a launch flag for v2 tools.** Spec: review 31 E-6. Writes: `web/src/ui/map-controls.tsx`, `web/src/ui/layers.ts`, client config. Done when: the founder's launch list is encoded and an e2e shows only the listed controls on a first visit. Est: 4 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — Launch list encoded ([record](decisions/founder-2026-12-24/web.md)). Other tools stay hidden until `FIRE_WATCH_LAUNCH_TOOLS` names them. `web/e2e/launch-list.e2e.ts` checks a first visit.*
- [ ] **R5-UX-7 — Founder review of the public pending copy keys.** Spec: review 31 E-7. Writes: `web/src/core/i18n/catalog-governance.ts`, `en.ts`, `bg.ts`. Done when: `PENDING_FOUNDER_REVIEW` holds no public-facing key in a launch-visible namespace. Est: 1 h agent + 15–25 founder-hours. Status: blocked-owner. *2026-10-30 — every public non-legal group cleared (copy C-REG); left: 45 privacy/disclaimer/accessibility keys for counsel (R5-BIZ-3) and 82 internal staffCuration keys behind L15 sign-off.*
- [x] **R5-UX-8 — Redundant channel for CVD-collapsed states.** Spec: review 31 E-8. Writes: `web/src/map/style-colors.ts`, `web/src/map/layer-registry.ts`, `web/src/map/fire-owns-red.test.ts`. Done when: the confirmed/likely, no-longer-detected/official and FWI-legend entries are gone from KNOWN_FINDINGS. Est: 4 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — Rings, weaves and edge weight carry the states without colour. `KNOWN_FINDINGS` is empty ([record](decisions/founder-2026-12-24/web.md)).*
- [x] **R5-UX-9 — PWA minimal shell: manifest, icons, service worker, offline snapshot.** Spec: review 31 E-9. Writes: `web/index.html`, `web/public/manifest.webmanifest`, `web/src/sw/`, `web/e2e/offline.e2e.ts`. Done when: an e2e loads once, goes offline, reloads and sees the last snapshot with an "as of" stamp. Est: 12 h. Status: done. 2026-12-21: the root shell and both locale catalogs support offline list reload with the last full public snapshot and its timestamp. Map tiles, account requests and web push are outside this shell.
- [x] **R5-UX-10 — Skip link and `<h1>`.** Spec: review 31 E-10. Writes: `web/src/ui/app.tsx`, `web/src/ui/pages/home.tsx`, catalogs, `web/e2e/a11y.e2e.ts`. Done when: the keyboard walk reaches the first row within 5 stops and axe reports no `page-has-heading-one`. Est: 1 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — The first fire is the second keyboard stop, and axe reports no `page-has-heading-one` ([record](decisions/founder-2026-12-24/web.md)).*
- [ ] **R5-UX-11 — Timing gate on real tiles, slow 3G, one real device.** Spec: review 31 E-11. Writes: `web/e2e/map-ready.timing.ts`, `web/e2e/timing/`, `docs/accessibility/records/`. Done when: the gate runs on the real tile fixture with a slow-3G advisory leg and one real-device record is filed. Est: 4 h. Status: blocked-external.
- [x] **R5-UX-12 — Static "new" marker under reduced motion.** Spec: review 31 E-12. Writes: `web/src/styles.css`, map layer paint. Done when: with `prefers-reduced-motion`, new detections show a static marker, asserted in e2e. Est: 1 h. Done 2026-12-21 — The map ring and localized row label share the counter’s seen state and require no animation.

### Group R5-BIZ — legal & business (review 32)

- [x] **R5-BIZ-1 — Settle CP1: replay report or recorded re-baseline.** Spec: review 32 E-1. Writes: docs/reports/cp1-2026.md, docs/GATES.md. Done when: the report exists with PCR/PLB numbers and the "replay" label, or GATES records a dated re-baseline signed by the founder. Est: 10 h. Status: blocked-owner. *2026-10-30 — done by the re-baseline branch: GATES §4 CP1′ records the dated re-baseline (R5-2), and the CP1 report records the miss.*
- [ ] **R5-BIZ-2 — Form the ЕООД and accept processor DPAs in its name.** Spec: review 32 E-2. Writes: docs/legal/dpa-inventory.md, docs/legal/ropa.md (controller row). Done when: the registry entry number is recorded and every `required` DPA row is marked accepted with a date. Est: 12 h. Status: blocked-owner.
- [ ] **R5-BIZ-3 — Engage a Bulgarian lawyer for ToS, privacy and DPIA review.** Spec: review 32 E-3. Writes: docs/legal/launch-checklist.md. Done when: an engagement on a fixed fee is recorded and the brief (09 + 32) has been sent. Est: 4 h. Status: blocked-owner.
- [x] **R5-BIZ-4 — Bring the RoPA/DPIA/LIA/DPA inventory to the as-built schema.** Spec: review 32 E-4. Writes: docs/legal/ropa.md, docs/legal/dpia.md, docs/legal/lia.md, docs/legal/dpa-inventory.md, docs/legal/README.md. Done when: every migration that creates a table with personal data (018, 026–031, 034, 035, V3 block) is cited by its correct file name, and GIBS, Sentry, Grafana and webhook recipients each have a DPA row. Est: 8 h. Status: engineering inventory updated 2026-12-21 through 062. D11–D14 and the notice draft await review. No legal sign-off.
- [ ] **R5-BIZ-5 — Decide and apply the repository licence.** Spec: review 32 E-5. Writes: LICENSE, package.json `license` fields, CONTRIBUTING.md. Done when: `gh repo view --json licenseInfo` returns non-null and every package declares the same licence. Est: 4 h. Status: blocked-external. *2026-10-30 — decided: AGPL-3.0-only + CC BY 4.0 + trademark policy (R5-3). Still open: the `pnpm licenses` sweep, the lawyer's check, then the file. Status: open (no longer blocked-owner on the choice).*
  *2026-12-24 — The dependency sweep found no blocking licence (GV-13). Open: the lawyer, then `LICENSE`.*
- [x] **R5-BIZ-6 — Write the missing licence files and fence the unlicensed inputs.** Spec: review 32 E-6. Writes: docs/licenses/{meteoalarm,protomaps,noto,copernicus-dem,terrarium,firesat,esri}.md. Done when: every adapter directory and every `credits.ts` source has a licence file, and FireSat/CelesTrak are marked fenced with a test or lint that blocks their public use. Est: 8 h. Status: inventory and restrictions implemented 2026-12-21.
  *2026-12-21 — FireSat runtime imports blocked and public CelesTrak predictions and swaths disabled. Credit, source and adapter inventory checked in CI. L-10 (R5-BIZ-6) requires renewed checks at beta and launch. Unresolved permissions remain restricted.*
- [ ] **R5-BIZ-7 — Name clearance and EUTM filing.** Spec: review 32 E-7. Writes: docs/legal/launch-checklist.md (M3). Done when: the clearance record is filed and the EUTM application number is recorded, or a written decision to launch unregistered exists. Est: 6 h. Status: blocked-owner.
- [x] **R5-BIZ-8 — Redistribution matrix and V2-Q4 answer.** Spec: review 32 E-8. Writes: docs/licenses/README.md, docs/V2-FEATURES.md (Q4). Done when: each source has a raw/derived/display-only verdict, and V2-G1/V3-D1/D3/D4 reference it as their gate. Est: 6 h. Status: engineering matrix complete 2026-12-21. External access remains blocked pending B4, final terms and approval.
- [x] **R5-BIZ-9 — Record the B2B freeze until CP2.** Spec: review 32 E-9. Writes: docs/V3-WORKPLAN.md, docs/V2-FEATURES.md. Done when: both files state the freeze and the date it lifts, and no new V2-G/V3-D/G item is marked in progress. Est: 1 h. Status: blocked-owner. *2026-10-30 — done: R5-6 keeps V2-G*/V3-D*/V3-G* frozen until CP2 has passed. It is stated in V2 §7 and V3-WORKPLAN §2.*
- [ ] **R5-BIZ-10 — Record funding outcomes and submit one CP2 application.** Spec: review 32 E-10. Writes: docs/EXTERNAL-ACCOUNTS.md, docs/reports/funding-2027.md. Done when: Eurostars, Galileo and Mapbox each have a recorded outcome, and one application has a submission receipt dated before 2027-04-30. Est: 38 h. Status: blocked-external.
  *2026-12-24 — Target named (GV-3). Open: the submission and the Galileo and Mapbox outcomes.*
- [~] **R5-BIZ-11 — ISKRA-aware positioning page and partner pitch.** Spec: review 32 E-11. Writes: docs/POSITIONING.md. Done when: the page names three differentiators that are verifiable in the product, and the WWF/Meteo Balkans outreach uses it. Est: 6 h. Status: blocked-owner.
  *2026-12-24 — [POSITIONING.md](POSITIONING.md) and pitch drafts written (GV-12). Nothing was sent. Open: the outreach.*
  *2026-11-07 — input recorded: ISKRA's "100 days" timeline (29 Jul – 6 Nov 2026) and a built-vs-claimed comparison are in `docs/COMPETITORS.md`. Reading: the latency and layer race is lost (VIIRS ~6 min from own reception vs FIRMS 1–3 h); ground-truth labels from the fire department are structural; our lead is governance and alert discipline, invisible on a map. Cooperation (E-11) is the main line. RISKS R6 updated to materialised.*
- [ ] **R5-BIZ-12 — PI insurance quote and a real 30-day cost sample.** Spec: review 32 E-12. Writes: docs/RISKS.md (R3, R11 note). Done when: a quote figure and a measured monthly infrastructure cost are recorded. Est: 4 h. Status: blocked-external.

### Group R5-SYN — synthesis

- [x] **R5-SYN-1 — Land the accepted round-5 RISKS and GATES proposals.** Spec: `reviews/00-summary.md` round 5; the Appendix A (b) of reviews 25–32 (RISKS rows for silent red `main`, scope ahead of v1, founder-queue growth, first boot in season, SES suspension, storage limitation, legal lead time, unlicensed inputs, two times on one map; gates CI-19, CI-20, CI-21, CI-12b, the CI-18 amendment, L-10 (R5-BIZ-6), the L-17 and L-10 amendments, CP1′). Writes: `docs/RISKS.md`, `docs/GATES.md`. Done when: each proposal is either in the file or recorded as rejected with a reason, and every added gate names its enforcing check or task. Est: 3 h. Status: done. Green in CI run [51774462733](https://github.com/IvanBBaev/fire-watch/actions/runs/51774462733).
  *2026-12-24 — Every proposal is landed or rejected with a reason ([record](decisions/founder-2026-12-24/governance.md)).*

### Group FD — follow-ups from the 2026-10-30 founder decisions

Rows the `docs/decisions/founder-2026-10-30/` records left as work. Each cites its row.

- [x] **FD-1 — H7 explanation route.** Spec: data-policy H7. Writes: `server/src/adapters/http/`, `server/src/core/alerts/`. Done when: authenticated `GET /api/zones/:zoneId/events/:publicId/explanation` returns the ruled shape for "why this alert" and "why no alert", scoped to the account's own zones, with route and integration tests. Est: 6 h. Done 2026-12-21. The latest decision is ordered by decision time, trigger sequence and log id. No matching decision returns `not_evaluated` with null metadata. Missing, foreign and deleted zones all return 404.
- [ ] **FD-2 — D5 recut to the picked candidates.** Spec: data-policy D5 (S1 = 239071, S2 = 41712 + 41713, S6 = 233724). Writes: `server/fixtures/S1`, `S2`, `S6`, the D5 harness. Done when: the three fixtures are cut from the picked EFFIS candidates and FIRMS archive, and the replay gates pass. Est: 6 h. Status: blocked-external (FIRMS archive, MAP_KEY).
- [x] **FD-3 — R5-DATA-5 power report.** Spec: data-policy R5-DATA-5. Writes: `server/src/core/fit/` (power report). Done when: `pnpm fit` prints n per stratum per fit season and the Wilson half-width, and applies the ruled gate rule before any label is seen. Est: 4 h. Implemented 2026-12-21 in clustering_fit_v2. Real DS-3 counts recorded in GATES §2 on 2026-12-21.
- [x] **FD-4 — Cluster retention: season + 30 days.** Spec: data-policy D1-e. Writes: retention job, OPERATIONS §6.2. Done when: clusters are pruned only after season end + 30 days and once the ADR-002 D7 replay floor is met, by a tested job, and the erasure plan is unchanged. Est: 3 h. Done 2026-12-21. Manual preview and bounded apply require explicit replay clearance for a live run. Tested with PostGIS as fire_watch_app.
- [x] **FD-5 — Demo-data banner for fixture deploys.** Spec: data-policy "Fixtures out of prod". Writes: `web/src/ui/`, catalogs, the deploy config. Done when: any public deploy that serves fixtures shows a permanent "demo data" banner, and a production deploy refuses to serve fixtures as live data. Est: 3 h. Status: done 2026-11-07 (f2a7012) — `DemoDataNotice` (`role="note"`, outside the degraded BannerSlot) renders on every build whose `dataSource` is not `live`; the Vite `fixturesOutOfProduction` plugin fails a `FIRE_WATCH_DEPLOY_ENV=production` build unless `VITE_FIRE_WATCH_DATA=live` and strips `fixtures/` from production output; `deploy.yml` records the two variables.
- [~] **FD-6 — S10 withdrawn-alert copy.** Spec: data-policy F16 (S10 re-author). Writes: `server/src/core/alerts/` copy, catalogs. Done when: the message sent when an alerted event is later quarantined as a static source is written, reviewed under the copy rule (claim less) and covered by S10. Est: 2 h. 2026-12-21: English draft and S10 replay preview tested. Only the earlier alert is withdrawn. The draft identifies a possible stationary heat source and explicitly leaves fire possible. Bulgarian translation and owner review remain pending. No new send or change to the invalidated suppression.
  *2026-12-24 — The copy is written in both languages and covered by S10 ([record](decisions/founder-2026-12-24/web.md)). Nothing is sent. Open: the owner arms phone alerts.*
- [x] **FD-7 — FireEvent provenance fields.** Spec: copy C-NS. Writes: `packages/contracts`, the snapshot writer, the web event detail. Done when: FireEvent carries `source_url` and `statement_ts` for official statements and the never-send lint's 10 remaining findings are gone. Est: 6 h. Done 2026-12-21. Snapshot and stream carry the latest matching publication. Corrections advance the cursor and withdraw the quote. Missing attribution falls back to the neutral badge.
- [~] **FD-8 — ROPA and privacy notice match the armed purge retentions.** Spec: thresholds-ops I4. Writes: `docs/legal/ropa.md`, the privacy catalog keys. Done when: the ROPA lists each armed retention (30 d / 400 d / 90 d) instead of "no purge job", and the erasure-ledger row cites counsel's answer. Est: 2 h. Status: blocked-owner (counsel for the ledger row; the rest is todo).
  *2026-12-24 — `docs/legal/ropa.md` lists every armed retention through migration 063. Open: counsel on the erasure ledger.*
- [ ] **FD-9 — Per-user per-season critical cap.** Spec: thresholds-ops D5 / V2-Q2 (provisional cap 4). Writes: alert dispatch, digest. Done when: criticals above the cap degrade to the digest, tested. Est: 4 h. Status: frozen (V2-C2, R5-1).

### Group ENG — open programming work, audited 2026-11-06

Audit of what is still to be programmed, taken on `main` at 86c0eb0 by reading TASKS and
checking the tree for the named files; nothing was run. V2 and V3 are frozen (R5-PROD-1), so
no new feature is listed. Rows keep their own specs; this group only sets the order and adds
the one item that had no row. Blocked rows (accounts, host, data, ЕООД, bot identity) are out
of this list until their blocker clears.

1. **CI.** R5-QA-1 and R5-SRE-1 passed on 0414339. R5-ARCH-1 still requires three
   consecutive successful runs and verified branch protection.
2. **Absent, no external blocker to write it:**
   - ~~R5-SEC-2: no `security-headers.ts`, no `web/public/_headers`.~~ Done 2026-11-07 (see the row).
   - ~~R5-SEC-3: per-IP and global magic-link mail budgets.~~ Done 2026-11-07.
   - ~~FD-5: demo-data banner, production refuses fixtures.~~ Done 2026-11-07.
   - ~~R5-SRE-5: no `Dockerfile`, `infra/compose.yaml`, `infra/deploy.sh`, `infra/proxy/`.~~
     Done 2026-11-08 (rehearsed on a local Debian 12 VM, `infra/rehearsal/README.md`).
   - ~~R5-SEC-8: no `gibs-route.ts`.~~ ~~R5-UX-10: skip link and `<h1>`.~~
     ~~R5-ARCH-2: freeze and removal dates.~~ Done 2026-12-25 (see the rows).
   - ENG-1 below.
3. ~~**Founder rulings awaiting translation and review:** FD-6.~~ Written in both languages
   2026-12-24. The owner arms phone alerts.
4. **Security and quality:**
   - R5-SEC-5 (needs an approval surface). ~~R5-SEC-6.~~
   - ~~R5-QA-3, 4, 5, 6.~~
   - R5-ARCH-7 (needs a first release tag).
   - R5-SRE-8 (needs a host).
   - ~~R5-UX-8.~~

- [x] **ENG-1 — Register or ledger the staff and curation routes.** 2026-12-20 — [Registration conditions](DARK-CODE.md#staff-access) recorded for all three adapters. The public API integration suite checks isolation with account sign-in both off and on. Staff activation remains under I1 and L15.

## Coverage note

Every item of review 13 §3.1–3.6 and every H/M/minor of review 14 maps to at
least one task above (A-track for the paper change, B–K for the code that makes
it real). Out-of-scope-for-season-1 items (IP final section) are deliberately
not tasks. If a new review lands, extend this file — one task per amendment,
same contract.
