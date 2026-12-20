import { fileURLToPath } from 'node:url';

import { it } from 'vitest';

import { assertPollingOrigin } from '../../../packages/contracts/src/polling-origin.js';
import { DEFAULT_CONFIG } from '../../src/core/config.js';
import { loadFixtureSnapshot } from './fixture.js';
import { startOrigin } from './origin.js';

it('serves the same polling contract as the PostGIS API journey', async () => {
  const origin = await startOrigin({
    // The test only requests HTTP data. Use the source shell so no web build is needed.
    distDir: fileURLToPath(new URL('../../', import.meta.url)),
    fixture: await loadFixtureSnapshot(),
    advertiseStaticCopy: false,
    staleByMs: 0,
  });
  try {
    await assertPollingOrigin(origin.baseUrl, DEFAULT_CONFIG.snapshotUrl);
  } finally {
    await origin.close();
  }
});
