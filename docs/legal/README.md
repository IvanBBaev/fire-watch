# Legal artifact set (TASKS I6)

> **DRAFT — requires legal review.** Nothing in this directory is legal advice or a
> ratified position. These are working drafts, written by engineering from the code and the
> review corpus, for a Bulgarian data-protection lawyer to correct and sign off. Where a
> fact needs the founder or the lawyer, it is marked **FOUNDER DECISION** or **⚖ LEGAL**.

| File                                       | Artifact                                                 | GDPR anchor       |
| ------------------------------------------ | -------------------------------------------------------- | ----------------- |
| [dpia.md](dpia.md)                         | Data protection impact assessment, incl. CJEU C-184/20    | Art. 35, 36       |
| [ropa.md](ropa.md)                         | Record of processing activities, per table and column     | Art. 30           |
| [dpa-inventory.md](dpa-inventory.md)       | Processors, recipients, conduits and the transfer register | Art. 28, 44–49   |
| [lia.md](lia.md)                           | Legitimate interest assessments                           | Art. 6(1)(f)      |
| [breach-runbook.md](breach-runbook.md)     | Breach runbook with КЗЛД 72 h and data-subject templates   | Art. 33, 34       |
| [launch-checklist.md](launch-checklist.md) | Launch checklist mapped to review 09's gates and questions | —                 |

## How claims are cited

Every statement about what the system stores cites where it comes from, in the form
`server/db/migrations/<file>.sql:<line>` or a source path. The original column references cover 001–012. The 2026-12-21 inventory
checks the migrations present through 062, including the gap after 036. A statement without a citation is a
position or a plan, not a fact about the system.

Short names used throughout:

- **09** — `docs/reviews/09-legal-licensing.md` (legal review; §5 is the GDPR delta).
- **05** — `docs/reviews/05-security.md` (security review; §5.3 is GDPR engineering,
  §5.7.2 is incident response).
- **ADR-004** — alert pipeline decisions, including A1.3 (retention and pseudonymization).
- **Erasure plan** — `server/src/core/erasure/erasure-plan.ts` (`erasure_plan_v9`).
- **Export schema** — `server/src/core/account-export/export-schema.ts` (`account_export_v1`).

## Implementation scope on 2026-12-21

- [RoPA §3](ropa.md) maps 15 account tables and eight staff tables. The
  `personal` backup class spans both. The account export and erasure plan
  share the account subset. Staff offboarding has its own lifecycle.
  See `server/src/adapters/db/pg-account-export.integration.test.ts` and
  `ERASURE_OUT_OF_SCOPE` in the erasure plan.
- `server/src/app/auth-wiring.ts` registers rate-limited export when the
  zone service and cipher are available. The webhook surface separately
  requires a sealer. Route registration does not establish deployment.
- [RoPA §4](ropa.md) distinguishes scheduled purges from retention proposals.
  Verify production execution, backup expiry and contracts before sign-off.

## Notice text for review

> When your browser loads the base map, OpenFreeMap (tiles.openfreemap.org)
> receives your IP address and requests for the area you view. When you
> compare satellite images, your browser requests tiles from NASA GIBS
> (gibs.earthdata.nasa.gov). Those requests also identify the imagery date.
> If Esri World Imagery is enabled and you select it, Esri receives your
> IP address and requests for the area you view.

Check against the deployed style and browser network trace before publishing
either language. The current [recipient inventory](dpa-inventory.md) separates
the allowed GIBS and OpenFreeMap origins from conditional Esri access.
