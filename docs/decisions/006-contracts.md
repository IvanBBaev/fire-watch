# ADR-006: Contracts are plain TypeScript, and wire versions live in them

*Date: 2026-12-24. Status: accepted. Supersedes ADR-005 Decision 3 on contracts (the
TypeBox bullet). The rest of ADR-005 stands.*

Inputs: review 25 (R-4, R-10, E-4, §5.3), ADR-003 A1.3 (additive members do not bump a
version). Decided under the founder's delegation of 2026-12-24
([record](founder-2026-12-24/architecture.md), R5-ARCH-4).

## Context

ADR-005 D3 said the web consumes TypeBox schemas from `@fire-watch/contracts`. No package
ever depended on TypeBox. The contracts package holds plain types and hand-written
validators. The documents the API serves were described twice: once in the server's
builders, and again in the web's parsers, which compared `schema_version` with a number.
A bump on the server compiled cleanly and the web then silently hid the layer.

## Decision 1 — Plain TypeScript, no schema library

Wire documents are TypeScript interfaces. Each parser validates by hand.

- The parsers check more than shape: a time window that runs backwards, an area outside its
  own band, a forecast without its model run. A schema would cover only the first half of
  each parser, and the second half would stay.
- **Rejected: TypeBox.** It adds a dependency and a rewrite of working parsers, and puts
  schema code in a bundle with a fixed budget (CI-12).
- **Rejected: types generated from OpenAPI.** There is no OpenAPI document until the public
  API (V2-G1).

## Decision 2 — One home for shapes and versions

- `packages/contracts/src/wire-versions.ts` holds the `*_SCHEMA_VERSION` constants. CEMS and
  the outline series keep theirs beside their parsers, which already live in contracts.
- `packages/contracts/src/wire-documents.ts` holds the shapes the server's builders return
  and the web's parsers produce. Where the web reads less, or narrows a member, it derives
  its type from the shared one.
- The snapshot, event detections and FWI forecast share their version only. The web turns
  the first two into its own model and does not read the third yet.
- Versions of *stored* documents stay with the server module that owns the store. A change
  to a stored file is not a change to the wire.

## Decision 3 — A bump must be signed on both sides

Importing the constant is not enough: after a bump the parser would compile and accept a
body nobody had checked it against. So each side restates every version once, checked with
`satisfies WireSchemaVersions`:

- `web/src/core/wire-versions.ts` for the parsers;
- `server/src/core/wire-versions.test.ts` for the builders.

To bump a version: change the constant, read the parser named beside the failing entry,
update it and its fixtures, then restate the number. Never restate it first.

## Consequences

- Bumping any wire version fails the web typecheck.
- The wire format did not change with this ADR.
- The type system cannot see a builder that changes meaning without changing shape. That
  still depends on the author bumping the version.
- The two tables are the only place outside contracts where a wire version is a number.
  Tests and fixtures may spell one, because a fixture is a recorded body.
