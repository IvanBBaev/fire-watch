# Earth Fire Alliance FireSat

**Evaluation only. No public use.** As of 2026-12-21 the project has no
recorded clearance for redistribution. Do not serve raw detections, derived
events, pass predictions or exports from this input.

The registry in `packages/contracts/src/sources.ts` reserves `efa:firesat`.
Attach-only status limits clustering and does not authorize distribution.
The adapter in `server/src/adapters/firesat/` uses constructed test data.
CI checks its reserved status and blocks runtime imports from outside the
adapter with the `firesat-evaluation-only` dependency rule.

Before activation, record the provider agreement, permitted products,
commercial scope, attribution, retention, redistribution conditions and
review date here. Revisit V3-Q5 and validation separately.
