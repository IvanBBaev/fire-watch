import {
  retentionBounds,
  type ClusterRetentionRequest,
} from '../core/clustering/cluster-retention.js';
import { ConfigError } from './config.js';

export function parseClusterRetentionArgs(args: readonly string[]): ClusterRetentionRequest {
  const flags = new Map<string, string>();
  for (const arg of args) {
    const match = /^--(run|season-end|replay-safe-through)=(.+)$/u.exec(arg);
    const key = arg === '--apply' ? 'apply' : match?.[1];
    if (!key || flags.has(key))
      throw new ConfigError('Invalid or duplicate cluster retention argument');
    flags.set(key, match?.[2] ?? '');
  }
  const request = {
    runId: flags.get('run') ?? '',
    seasonEnd: flags.get('season-end') ?? '',
    replaySafeThrough: flags.get('replay-safe-through') ?? '',
    apply: flags.has('apply'),
  };
  try {
    retentionBounds(request);
  } catch {
    throw new ConfigError(
      'Expected --run=ID --season-end=YYYY-MM-DD --replay-safe-through=YYYY-MM-DD covering the season, optionally --apply',
    );
  }
  return request;
}
