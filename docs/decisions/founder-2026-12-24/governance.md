# Founder decisions 2026-12-24 — governance, gates and funding

On 2026-12-24 the founder delegated every open decision that analysis can settle. This file
records the governance ones, in the format of the
[2026-10-30 records](../founder-2026-10-30/governance-product.md). "Adopted" means adopted under
that delegation. It is not a signature, a legal approval or proof that something was done. Acts
that need the founder, a lawyer or an outside party are listed at the end. The founder can
overrule any row, and an overruled row is replaced by a dated line here.

| ID | Question | Decision | Rationale (cite §) | Implemented in | Revisit when |
|---|---|---|---|---|---|
| GV-1 | Batch Q4: weekly decision batches with a default on expiry? | **Yes.** One sitting a week, at most 60 minutes and 25 rows. A reversible (`yes`) row takes its default seven days after its due date, if it was issued in a batch after today. Legal, licence, retention, checkpoint, test-season and public-copy rows never default. | 26 E-4 and §5.3. Without a default the queue only grows. The seven days and the "issued after today" limit stop old rows from expiring at once without having been read. Rejected: no defaults (the state that produced the queue), and defaults for every row (irreversible harm by silence). | [batches/README.md](../batches/README.md) | Two defaults in a row are overruled |
| GV-2 | Batch Q5: what if the beta has fewer than 500 alert-armed users at CP2? | **500 stays the leg.** From 200 to 499 the launch proceeds with L-1 signed, and K1 is re-measured at CP3. **Below 200 only the map launches.** Alerts stay with the beta cohort until 200 accounts have been alert-armed for 14 days and L-1, L-7 and L-8 hold. | 26 §5.5 and Q5 propose deferring the whole launch below 200. GATES §4 already launches with 0 of 3 legs, so any floor is stricter than today. A small cohort leaves dispatch untested at size, but says nothing against the read path, which needs no accounts. Deferring the map would cost a season without making alerts safer. | GATES §4 CP2 | CP2 on 2027-04-30 |
| GV-3 | Batch Q6, R5-PROD-8, R5-BIZ-10: which 2027 funding application? | **CASSINI Challenges 2027.** Fallback: the next CASSINI Business Accelerator batch. The draft is due 2027-02-26 and the submission 2027-04-16, before CP2. **Skip Eurostars-3 call 12** unless a foreign SME partner already exists. НИФ is watched only. If neither CASSINI window is open by 2027-04-16, CP2 leg 2 is recorded as missed. | See [Funding evidence](#funding-evidence). 10 §5.3 allows single-applicant instruments of at most 40 hours. Challenges fits best and, per 10 §5.4, accepts individuals, so it does not wait for the ЕООД. The accelerator accepted only registered companies in its last call. | IMPLEMENTATION-PLAN WP10 | A 2027 call is published |
| GV-4 | CP1′ date, and what the business pause covers | CP1′ is **15 January 2027**, by R5-2's own rule. The pause stops public promotion, beta recruitment and spend beyond infrastructure. It does not stop engineering, legal formation, funding applications or one-to-one partner conversations. | The 2026-11-15 trigger was not met: no MAP_KEY is on record, and DATASETS DS-1 says "Not yet". GATES §4 pauses "marketing" without defining it, while CP2 is scored on a partnership and an application. Blocking those would make CP2 unreachable by definition. | GATES §4, reports/README | shadow-PLB passes on live rows |
| GV-5 | R5-SRE-13: can one person satisfy L-12 box 2? | **Yes when no severe event is active.** During one, a single operator may engage the kill switch or roll back to `last_good`. New code still needs a second person's acknowledgement. | 27 E-13. 06 §5.7 wants a second look when a mistake costs most. A solo cool-off was considered and rejected: a tired operator who waits 15 minutes is still one person. Rollback and the kill switch cover both real emergencies, bad code and bad sends. The gate code needs no change. | GATES §3 note under L-12 | A second person is named |
| GV-6 | 27 Q3: is a throwaway VM acceptable as "staging"? | **Yes**, if it is provisioned from the production contract with the same image and compose file. No permanent staging before U-10. | 27 E-7 and §5.6: under €0.10 a month against a second permanent server. A rehearsal needs the same build, not the same uptime. | GATES §3, L-12 (6), L-15, L-17 | First B2B customer with an SLA |
| GV-7 | Batch Q7: show built, proven and accepted separately? | **Yes**, with V2/V3 hours outside the percentage. | 26 E-5: one number of 75 % hides that nothing has run on a host. | R5-PROD-5 | — |
| GV-8 | R5-QA-8: when does the live shadow start? | **No later than 2027-02-01**, with accounts and host by 2027-01-15. If no host records on 2027-02-01, May 2027 is re-targeted that day. | 29 §5.5 works back from L-7's two windows. 26 set the same consequence for a host by 2026-11-30, and that date has passed. 27 Q2 gives 2027-01-15 as the last workable account date. The gates themselves do not move. | GATES §3.1, RISKS §2 | 2027-02-01 |
| GV-9 | R5-SRE-14: which cost ceiling? | **Fixed infrastructure costs ≤ €25/month**, stated in the same words in ANALYSIS, EXTERNAL-ACCOUNTS and RISKS R3. Legal, accounting, trademark, domain and insurance costs are outside it. | 27 E-14, Q7 and §5.6. The €6–21 server band plus the €2 seasonal voice line fits. ANALYSIS's €10–30 allowed spending that R3 forbids. 32 §5.5 shows that year-one legal costs are far larger, so hiding them under this number would mislead. | the three files | A 30-day cost sample exists (R5-BIZ-12) |
| GV-10 | R5-DATA-12: may NOAA-20 stand in for NOAA-21 in L-14? | **Yes, as an assumption stated in every report.** The result stays `pass_unproven`, and it is re-checked on the first full live month of NOAA-21. | 30 E-12 and Q4. Same instrument family, but no NOAA-21 archive exists to prove it. | GATES L-14 | First full live month of NOAA-21 |
| GV-11 | R5-PROD-7: beta plan | **[BETA-PLAN.md](../../BETA-PLAN.md) adopted** as the working plan. The consent text stays a draft until counsel approves it. | 26 E-6, 10 §4 and §7.3. | BETA-PLAN.md | The pause lifts, or CP2 |
| GV-12 | R5-BIZ-11 and 32 Q6: compete with ISKRA or cooperate? | **Cooperate on map and data. Stand apart on alert discipline, honesty and accountable alerts.** One contact with ISKRA comes before any other partner pitch. | 32 §5.5 and COMPETITORS: the latency and layer race is lost, and their fire-service labels cannot be reproduced alone. | [POSITIONING.md](../../POSITIONING.md) | ISKRA answers, or publishes an alert policy |
| GV-13 | R5-BIZ-5: does the dependency sweep allow AGPL-3.0-only? | **No blocking licence found.** The `LICENSE` file is still not added, because R5-3 also requires the lawyer's confirmation. | See [Dependency licence sweep](#dependency-licence-sweep). | This record | The lockfile changes, or the lawyer answers |

## Funding evidence

Searched on 2026-12-24. "Not published" means that the search found no announcement. The EUSPA and
НИФ sites did not answer a direct request from this machine, so those two rows rest on search
results and must be opened by hand before anyone acts on them.

| Instrument | What is known | Verdict |
|---|---|---|
| CASSINI Challenges 2027 | **Not published.** The [2026 edition](https://www.euspa.europa.eu/sites/default/files/documents/CASSINI_Challenges_2026-Information_Webinar_1.pdf) closed on 26 March 2026 with 12 prizes of €100,000. Eligibility for 2027 is unknown until the rules appear. | Primary |
| CASSINI Business Accelerator | Batch 8 took applications from 17 August to 2 October 2026 and runs until 30 April 2027 ([terms](https://www.cassini.eu/accelerator/terms-conditions), read directly). The applicant had to be a registered company and an SME. The next window is **not published**, and sources disagree on whether it opens in spring or in August. | Fallback; needs the ЕООД |
| Eurostars-3 call 12 | Reported open from 17 December 2026 to 4 March 2027, 14:00 CET, with a €200,000 Bulgarian budget ([НИФ](https://nif.government.bg/)). It needs at least two independent organisations from two countries. | Skip without a partner |
| НИФ national session | **Not published** for 2027 ([НИФ](https://nif.government.bg/)). | Watch |
| Cloudflare Project Galileo | No application is on record here. The [application form](https://www.cloudflare.com/galileo/) asks for a live website and non-profit status. | Apply after the first deploy |
| Mapbox community | No application or outcome is on record here. | Optional; the self-hosted tiles do not depend on it |

## Dependency licence sweep

Run on 2026-12-24 over the installed packages of `pnpm-lock.yaml` (sha256 `06bbc4b6…`), by reading
each `package.json` licence field. This is an engineering check, not legal advice. Platform
packages that are not installed on this machine were not read.

| Licence, runtime packages only | Packages | Compatible with AGPL-3.0-only? |
|---|---:|---|
| MIT, or MIT/Apache-2.0 at choice | 71 | Yes |
| ISC | 12 | Yes |
| BSD-3-Clause | 7 | Yes |
| BSD-2-Clause | 2 | Yes |
| MPL-2.0 (`@resvg/resvg-wasm` 2.6.2) | 1 | Yes, through MPL §3.3. The package ships no licence file, so our distribution must add the notice and a link to the source |
| Custom (`h5wasm` 0.10.3) | 1 | No conflict found. NIST public-domain style terms plus HDF5's BSD-style terms. The notices must be kept. The text is not a standard licence, so counsel confirms it |

- **Development only:** also Apache-2.0, BlueOak-1.0.0, Python-2.0, Unlicense and MPL-2.0
  (`axe-core`, `lightningcss`). None is distributed with the product, and none blocks the grant.
- **Image contents:** `dbmate` is copied into the image and needs its notice kept. PostGIS, nginx
  and Alloy run as separate programs from their own images.
- **Data, fonts and tiles** keep their own terms in [`licenses/`](../../licenses/README.md). The
  code licence does not cover them.

## Round-5 proposals for RISKS and GATES (R5-SYN-1)

| Review | Proposal | Outcome |
|---|---|---|
| 25, 27, 29 | Silent red `main` (three rows) | Added to RISKS as one row |
| 25, 26 | Build-ahead surface; scope ahead of v1 | Added as one row |
| 25 | Server/web wire drift | Added |
| 25 | Connection exhaustion or a second worker | **Rejected as an open risk.** Closed by R5-ARCH-6 and R5-ARCH-9: the budget is asserted at boot, a lock stops a second worker, and the soak passed |
| 25 | K4 gate: three green runs, ledger, budget, soak | Green runs added as L-18. The rest **rejected as a gate**: the budget is enforced at boot, OPERATIONS §9.2 owns the soak, and R5-ARCH-2 owns the kill dates |
| 26 | Founder-queue growth | Added, merged with review 31's copy bottleneck |
| 26 | Day 0 slip | Added. The 2026-11-30 trigger has fired, and the next dates are GV-8 |
| 26, 30 | CP1′ on 18 December or 15 January | Already in GATES §4. The date is now resolved (GV-4). Review 30's use of 2025 stays **rejected** by R5-2 |
| 26 | CP2 partial-miss rule | Added, modified (GV-2) |
| 27 | First boot in season | Added |
| 27 | L-18 CI truth | Added. The run-history half is manual for now |
| 27 | L-17 amendment | Added |
| 28 | Secret leak; SES suspension; storage limitation | Added. Built mitigations are named in the rows |
| 28 | Pre-deploy security gate; pre-staff gate | Added as L-19 and L-20. In L-19 a purge target may stay unarmed for a dated legal reason, because the erasure ledger waits for counsel |
| 29 | Identity and erasure unproven on a real database | **Rejected as an open risk.** Closed by R5-QA-4 and guarded by CI-20 |
| 29 | Gates judged on too little live data | Added, merged with review 30's "2026 is unrecorded" |
| 29 | Replay on self-authored truth | Added |
| 29 | CI-19, CI-20, CI-21 | Added. CI-19 is only partly enforced until the owner protects `main` |
| 30 | Winter fit window | Added. The 2026-11-20 date has passed |
| 30 | §2 power rule | Already in GATES §2 |
| 31 | Two times on one map | **Rejected as an open risk.** Closed by R5-UX-1, with an e2e |
| 31 | No offline shell | **Rejected as an open risk.** Closed by R5-UX-9, with an e2e |
| 31 | CI-12b; CI-18 amendment | Added |
| 32 | Legal lead time | Added. The 2026-11-30 trigger has fired |
| 32 | Unlicensed-input drift | Added, enforced by the licence inventory test |
| 32 | R6 update; CP1 note | Already in RISKS and GATES |
| 32 | L-10 addition | Added to the R5-BIZ-6 row |

## Still owner action

1. Register the FIRMS MAP_KEY and start the DS-1 fetch **before 2027-01-15**. Without it CP1′ is
   recorded as missed.
2. Open the host, R2, monitoring and mail accounts by **2027-01-15**.
3. File the ЕООД by **2027-01-08** and engage the lawyer. Zones need the entity by early
   February.
4. Protect `main` and turn on secret scanning and push protection.
5. Name the second person: kill switch authority, hotfix acknowledgement and curation review.
6. Contact ISKRA, then the partners in POSITIONING §4. Nothing has been sent.
7. Check the CASSINI pages by hand in January, and submit the application.
8. Get counsel's answer on the beta consent text, the trademark policy and the licence grant.
