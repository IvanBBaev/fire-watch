import { describe, expect, it } from 'vitest';
import { retentionBounds } from '../core/clustering/cluster-retention.js';
import { parseClusterRetentionArgs } from './cluster-retention-config.js';

const flags = ['--run=1', '--season-end=2024-02-29', '--replay-safe-through=2024-02-29'];
describe('cluster retention', () => {
  it('keeps the full final UTC day plus thirty days and previews by default', () => {
    const request = parseClusterRetentionArgs(flags);
    expect(request.apply).toBe(false);
    expect(retentionBounds(request)).toEqual({
      cutoff: '2024-03-01T00:00:00Z',
      notBefore: '2024-03-31T00:00:00Z',
    });
    expect(parseClusterRetentionArgs([...flags, '--apply']).apply).toBe(true);
  });
  it('cannot accept a future clearance early', () => {
    const request = parseClusterRetentionArgs(flags);
    expect(retentionBounds({ ...request, replaySafeThrough: '2024-05-01' }).notBefore).toBe(
      '2024-05-02T00:00:00Z',
    );
  });
  it('refuses missing, ambiguous or incomplete clearance even with apply', () => {
    for (const args of [
      flags.slice(0, 2),
      [...flags, '--apply'],
      [...flags, '--force'],
      ['--run=0', ...flags.slice(1)],
      ['--run=9223372036854775808', ...flags.slice(1)],
      [...flags.slice(0, 2), '--replay-safe-through=2024-02-28'],
      [...flags.slice(0, 2), '--replay-safe-through=2024-02-30'],
    ]) {
      expect(() => parseClusterRetentionArgs([...args, '--apply'])).toThrow();
    }
  });
});
