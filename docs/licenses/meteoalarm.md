# MeteoAlarm warnings

| Field | Record |
| --- | --- |
| Canonical detection ID | None. This is not a detection feed. |
| Use | National Atom feeds and CAP details, freshness ID `meteoalarm:warnings` |
| Terms or review status | Legacy feed notice and additional redistribution terms |
| Inventory date | 2026-12-21 |

The [API portal](https://api.meteoalarm.org/) lists CC BY 4.0 and requires
approval for token access. Checked 2026-12-21. Our adapter reads the legacy
Atom service. The [Greek feed](https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-greece)
capture dated 2026-10-24 in `server/src/core/meteoalarm/__fixtures__/meteoalarm-feeds.ts`
explicitly mentions “additional requirements for redistributing”.

Keep the issuing authority, level, area, validity and link to the original
warning. Confirm those additional conditions with the provider before
enabling public redistribution or forwarding CAP documents. The portal
description alone does not clear the legacy service.

## Credit register

From `packages/contracts/src/credits.ts`. Preserve placeholders until rendering.

- `meteoalarm` — Copyright © [YEAR] MeteoAlarm.Org. Licensed under terms equivalent to CC BY 4.0
