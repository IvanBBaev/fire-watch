# Server modules outside the application entry points

## Staff access

The public API does not register these three route families. Enabling account
sign-in does not enable staff access. There is currently no switch that does so.

| HTTP adapter | Route prefix | Conditions for registration |
| --- | --- | --- |
| [staff-session-route.ts](../server/src/adapters/http/staff-session-route.ts) | `/api/v1/staff/session` | Configure a dedicated staff host, origin and cookie, a primary sign-in mail sender, WebAuthn relying party and TOTP keyring. Wire the staff session store and second-factor flows on that host. |
| [staff-members-route.ts](../server/src/adapters/http/staff-members-route.ts) | `/api/v1/staff/members` | Register alongside staff sessions with the staff authenticator and membership store. Verify member and administrator permissions before enabling access. |
| [staff-curation-route.ts](../server/src/adapters/http/staff-curation-route.ts) | `/api/v1/staff/curated-statements` | Require the same staff authenticator, the curation store, approval of the [editorial standard](EDITORIAL-STANDARD.md) and separate curator and reviewer accounts. Rehearse the two-person approval flow before enabling access. |

When adding a dedicated staff host, retain the public API isolation checks in
[api.integration.test.ts](../server/src/app/api.integration.test.ts). Test staff
access separately on the configured host.

## Server reachability exceptions

`pnpm run boundaries` checks the TypeScript dependency graph from the API,
worker and CLI entry points. Tests and their helpers cannot make an otherwise
unused module reachable. List one exact path per exception and remove the row
when the module is wired or deleted. Paths in the table are relative to the
repository root.

| Module | Reason |
| --- | --- |
| `server/src/adapters/crypto/aes-gcm-totp-sealer.ts` | I1 staff second factors require a dedicated staff host. |
| `server/src/adapters/crypto/staff-ceremonies.ts` | I1 staff second factors require a dedicated staff host. |
| `server/src/adapters/crypto/totp.ts` | I1 staff second factors require a dedicated staff host. |
| `server/src/adapters/crypto/webauthn.ts` | I1 staff second factors require a dedicated staff host. |
| `server/src/adapters/db/pg-incident-log-store.ts` | I1 incident log persistence requires the staff workflow. |
| `server/src/adapters/db/pg-shadow-store.ts` | H8 candidate writes stay separate from live dispatch. |
| `server/src/adapters/db/pg-staff-session-store.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/adapters/db/pg-staff-store.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/adapters/firesat/firesat-client.ts` | R5-DATA-9 reserves FireSat pending source validation. |
| `server/src/adapters/firesat/firesat-format.ts` | R5-DATA-9 reserves FireSat pending source validation. |
| `server/src/adapters/firesat/firesat-poller.ts` | R5-DATA-9 reserves FireSat pending source validation. |
| `server/src/adapters/http/staff-curation-route.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/adapters/http/staff-members-route.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/adapters/http/staff-session-route.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/adapters/sandbox/bunzip2.ts` | Offline satellite decoding experiments and synthetic inputs only. |
| `server/src/adapters/sandbox/lsa-502-synthetic.ts` | Offline satellite decoding experiments and synthetic inputs only. |
| `server/src/adapters/sandbox/lsa-frp-pixel-decoder.ts` | Offline satellite decoding experiments and synthetic inputs only. |
| `server/src/adapters/sandbox/mtg-li-flash-decoder.ts` | Offline satellite decoding experiments and synthetic inputs only. |
| `server/src/adapters/sandbox/mtg-li-synthetic.ts` | Offline satellite decoding experiments and synthetic inputs only. |
| `server/src/app/staff-totp-config.ts` | I1 staff access requires the dedicated host and registration conditions above. |
| `server/src/core/alerts/budget-cutoff.ts` | A1.12 recipient approval policy awaits dispatch integration. |
| `server/src/core/alerts/templates/lint-corpus.ts` | H6 copy examples run under CI-10. |
| `server/src/core/clustering/snapshot.ts` | CI-2 batch outcome serialization for replay assertions. |
| `server/src/core/ingest/lsa-saf-slots.ts` | Slot selection for the pending geostationary feed. |
| `server/src/core/ports/shadow-store.ts` | H8 write contract for the candidate runner. |
| `server/src/core/qa/grid-zones.ts` | CP1 synthetic lattice for shadow evaluation. |
| `server/src/core/qa/shadow-pcr.ts` | CP1 offline perimeter coverage evaluation. |
| `server/src/core/replay/double-run.ts` | CI-2 deterministic replay assertions. |
| `server/src/core/staff/staff-session.ts` | I1 staff access requires the dedicated host and registration conditions above. |
