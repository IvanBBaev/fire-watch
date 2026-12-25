# Founder decisions 2026-12-24 — architecture

On 2026-12-24 the founder delegated every open decision that analysis can settle. This file
records the architecture ones that review 25 left open: the contract technology, the end of
the V3 freeze and the fate of code nobody runs.

| ID | Question | Decision | Rationale (cite §) | Implemented in | Revisit when |
|---|---|---|---|---|---|
| R5-ARCH-4 | TypeBox or plain TypeScript for the contracts (25 Q2)? | **Plain TypeScript** with hand-written parsers. | 25 E-4, §5.3. It is what was built. The parsers also check meaning (times in order, an area inside its band), which a schema would not replace. Rejected: TypeBox, for a dependency, a rewrite and bundle weight; types generated from OpenAPI, because there is no such document before V2-G1. | [ADR-006](../006-contracts.md) | A third party needs a machine-readable schema (V2-G1). |
| R5-ARCH-4b | How does a version bump reach the web? | **Both sides restate every version**, and the typecheck fails until they do. | 25 §5.3. Importing the constant alone would let the parser accept a new body unread. The restated number is the reader's signature. | `web/src/core/wire-versions.ts`, `server/src/core/wire-versions.test.ts` | — |
| R5-ARCH-4c | Do stored documents share the wire's version? | **No.** Each keeps its own beside the store. | The lightning store is at 2 while its wire body is at 1. One number would force a change on readers who see none. | Wind, MeteoAlarm and lightning modules in `server/src/core` | — |
| R5-ARCH-2 | What exactly lifts the V3 freeze (25 Q1)? R5-1 said seven days on a host with live ingest and green CI. | R5-1 stands, made checkable. For the **same seven consecutive days**: API and worker on the provisioned host, live detections every day, **no critical loop or meta-alert page open for over an hour**, last CI run on protected `main` green. Then the **owner writes a dated line in R5-1**. | 25 E-2 asks for green monitors. An hour tolerates one restart but not a night of failure. A written line keeps the lift a decision and not a side effect. The B2B rows still wait for CP2 (R5-6). | V3-WORKPLAN §2 | The seven days have passed. |
| R5-ARCH-2b | Does dark code get a kill date (25 Q6)? | **Yes, every row.** Test support is the only exception. | 25 Q6 and §5.2. Every dark module costs migrations, erasure rows and review time with no user. | [DARK-CODE.md](../../DARK-CODE.md) | — |
| R5-ARCH-2c | Which dates? | **2027-03-01:** staff access, FireSat, the satellite decoders, the unwired budget cutoff. **2027-06-01:** accounts, zones, alert sending, mail feedback, and the shadow evaluation. **2027-10-31:** webhooks. | 1 March is the date review 25 proposes for code that nothing can switch on. 1 June gives v1's own features until the fire season starts, and the shadow tools a month after CP2 (30 April 2027). Webhooks are frozen until CP2 (R5-6), so they get the 2027 season. | DARK-CODE "Switches" and "Exceptions" | On each date. |
| R5-ARCH-2d | What happens on the date? | **One review: delete, or write down why it stays** and move the date by at most six months. No script deletes. | A date that deletes by itself could remove an alert path because a mail account was late. A date without a duty to answer would be ignored. | DARK-CODE "Reviews" | A row is extended twice. |
| R5-ARCH-2e | Does a passed date fail CI? | **Only the daily run.** Pull requests get a warning. | A date must not block an urgent fix. The daily failure already reaches the owner. | `scripts/reachability.mjs` | — |
| R5-ARCH-2f | Are operator commands dark code? | **No.** They are listed with their TASKS row and have no kill date. A new command without a row fails the check. | 25 §5.2 calls them legitimate tooling. | DARK-CODE "Operator commands" | — |
| ARCH-MIG | Migrations 063 and 064 were reserved for V3-C1 and V3-C5, and v1 used them for staff-address redaction and the operator outbox. Who moves? | **The V3 rows:** V3-C1 to **072**, V3-C5 to **073**. 074–079 stay spare. | V3-WORKPLAN §3: a number in use never changes. Neither V3 item has started, so moving a reservation costs nothing. | V3-WORKPLAN §2, §3, §4 | — |

## Still owner action

- Write the dated line in [R5-1](../founder-2026-10-30/round5.md) when the seven days are done.
- Answer the first kill-date review on **2027-03-01**.
