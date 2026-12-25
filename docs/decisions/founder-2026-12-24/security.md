# Founder decisions 2026-12-24 — security and privacy

On 2026-12-24 the founder delegated every open decision that analysis can settle. This file
records the security and privacy ones that review 28 left open. Nothing here is legal advice
or a legal sign-off. Where counsel must decide, the row says so and the safer behaviour holds.

| ID | Question | Decision | Rationale (cite §) | Implemented in | Revisit when |
|---|---|---|---|---|---|
| R5-SEC-4 | How long does the staff audit trail keep an address? | **90 days**, then the address is nulled and the row stays. The row itself is purged at **24 months** (731 days). Both run in the daily purge. | 28 E-4. An address helps investigate a stolen session, which surfaces in weeks. Actor, action and state hashes carry the accountability after that. 24 months is already the register's number (05 §5.4.3) and migration 026 already had the function; only the job was missing. Rejected: truncating to a /24, which keeps personal data with little investigative use. | Migration 063, `purge-plan.ts`, `pg-erasure-purge.ts` | Counsel's review of LIA-6, or an investigation that needed an older address. |
| R5-SEC-4b | Arm the erasure ledger? | **No, it stays `null`.** | It is the evidence that an erasure ran, so its lifetime is an accountability question for counsel (thresholds-ops I4). Review 28 proposes horizon + 30 days. Keeping hashes too long is recoverable and deleting evidence is not. | `purge-plan.ts` (unchanged) | Counsel answers. |
| R5-SEC-4c | Change the retentions armed on 2026-10-30 to review 28's shorter numbers (links 7 d, tombstones 35 d, decision log 90 d)? | **No.** | They were decided with reasons after the review was written. The decision log at 400 days is what answers "why no alert?" for the past season. | — | Counsel's review of `ropa.md`. |
| R5-SEC-5 | What makes two staff members two people? | The approver must use a **WebAuthn key** that is not the creator's, must **not have been admitted by the creator**, and **both** sides must have been admitted at least **7 days** ago. Re-admission counts as admission. An unrecorded admission is refused. | 28 E-5 and §5.1. The review puts the 7-day rule on the approver only. It is applied to both, because a puppet can just as well draft while the real operator approves. The reverse link stays allowed (the approver may have admitted the creator), otherwise a founder and the one person they admit could never approve anything. | Migration 063 (`admitted_at`, `admitted_by`), `staff-policy.ts` | A real second operator joins, or the staff plane gets an approval surface. |
| R5-SEC-5b | What may one operator do alone (28 Q1)? | **ADR-004 A1.4 as written:** `solo_cooloff`, 15 minutes, preview confirmed by typing the event id, 1 release per event and 2 per 24 h. Added: a security key, never a notice that belongs to no event, and refused when an eligible second person exists. | 28 Q1 proposes a hard stop at B = 500. That would leave everyone after the 500th person near a very large fire without an alert, which is the failure A1.4 exists to prevent. The cool-off, the caps, G and the breaker already bound a mistake. A broadcast with no event is where a sock-puppet does the most harm, and nobody's safety needs it at once. | `decideSoloRelease` in `staff-policy.ts`, OPERATIONS §8.4 | The T-approver is named (A1.4). |
| R5-SEC-7 | Whom does the origin believe about the client's address? | **Named peers only.** The proxy passes `CF-Connecting-IP` on only from Cloudflare's published ranges. The API accepts it only from `FIRE_WATCH_CLIENT_IP_TRUSTED_PEERS` and does not start with the header configured and no peers. | 28 E-7. The host firewall opens when it has no Cloudflare list (`fw-cloudflare-ips`), so it cannot be the only guard. A Cloudflare range missing from the file costs its visitors a shared rate-limit key, not an outage. | `infra/proxy/nginx.conf`, `infra/compose.yaml`, `client-key.ts`, `api-runtime-config.ts` | Cloudflare changes its ranges; the first host (the deploy smoke's direct-to-origin check). |
| R5-SEC-8 | NASA GIBS: client-direct or relayed (28 Q4)? | **Relayed by our API.** One layer, one zoom, only tiles over the polled area and only past days. 1,200 upstream tiles an hour, 240 requests a minute per client, 16 MiB in memory. One client may cause at most 240 new tiles an hour, a fifth of the shared budget. The GIBS host leaves the web policy. | 28 E-8. A direct request tells NASA the reader's address and which fire they are looking at. The set of tiles is small and repeats, so the edge absorbs most of the egress. It is done despite the V2 freeze because it repairs the privacy of merged code, which R5-1 allows. | `gibs-route.ts`, `gibs-tile.ts`, `gibs-tile-client.ts`, `before-after.ts`, `_headers` | Upstream budget refusals appear in season, or NASA publishes a limit. |
| R5-SEC-8b | OpenFreeMap: relay too? | **No. It stays direct and is named in the privacy notice.** | 28 Q4. Relaying a basemap means carrying every map view through a 4 GB host. Self-hosted tiles (Track G) solve it properly. | Notice draft in `docs/legal/README.md` | Track G's tiles are live. |
| R5-SEC-Q5 | Rotation for the webhook-secret and TOTP keys (28 Q5)? | **Webhook secrets get a re-seal job like the zone one, built before webhooks are switched on. TOTP keys rotate by re-enrolment.** | Webhook secrets belong to customers, so losing a key means asking each of them to act. There are a handful of staff, and enrolling again takes a minute. Webhooks are frozen until CP2 (R5-6), so building the job now would spend v1 time on dark code. | Decision only | The B2B freeze lifts (CP2). |
| R5-SEC-1 | How does the secret scan treat fake keys in tests? | **Exceptions name the exact value, not the file.** The scan covers the full history and is a step of `Supply chain`, not a sixth required check. | 28 E-1 proposes allowlisting test files by path. A real key pasted into such a test would then pass. A key deleted later is still leaked, hence the history. | `.gitleaks.toml`, `ci.yml` | A new fake value needs an exception often |

## Known limit of the two-person rule

One person who controls the mailbox and key of a second account for more than a week can still
pass if that account drafts and they approve. Software cannot tell this from two people. The
honest path for a lone operator is the solo mode, which records itself as solo.

## Before staff access is switched on

An independent review on 2026-12-24 found gaps in code that nothing can reach yet. Each is a
registration condition in [DARK-CODE.md](../../DARK-CODE.md#staff-access).

- **One physical key on two accounts passes the key check.** An authenticator makes a new
  credential id per registration, so comparing ids proves nothing about the device. Until
  registration excludes every staff credential, the rule rests on admission alone.
  *Done 2026-12-25. The browser enforces the exclusion, so an altered client can ignore it:
  admission stays the real guard.*
- **Only the first member may be a bootstrap.** `createMember` without an actor records the
  member as admitted by themselves. It must refuse once any member exists. *Done 2026-12-25.*
- **The approval must count its own inputs.** `decideSoloRelease` is told how many releases
  happened and whether a second person exists. Both must be read under the approval's lock.
- **Members re-admitted before migration 063** keep their original admission date. No database
  held staff when it was written, so nobody is affected.

## Still owner action

- **GitHub settings:** secret scanning, push protection, private vulnerability reporting
  (`SECURITY.md` relies on it) and branch protection.
- **Counsel:** the erasure-ledger retention, and LIA-6 (staff audit and contributor links).
- **Name the T-approver** (ADR-004 A1.4). Until then broadcasts run in solo mode.
- **Privacy notice:** publish the revised text once counsel has read it.
