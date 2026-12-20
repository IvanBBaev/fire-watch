# Optional API routes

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
