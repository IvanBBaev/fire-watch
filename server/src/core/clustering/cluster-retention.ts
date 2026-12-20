/** FD-4. Dates name the last included UTC day. D7 specifies evidence to
 * preserve, not a duration, so age alone can never authorize pruning. */
import { isoFromEpochMs } from '../ports/clock.js';

const DAY_MS = 86_400_000;
function afterDay(day: string): number {
  const ms = Date.parse(day + 'T00:00:00Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/u.test(day) ||
    !Number.isFinite(ms) ||
    isoFromEpochMs(ms).slice(0, 10) !== day
  )
    throw new RangeError('Expected a valid UTC day (YYYY-MM-DD)');
  return ms + DAY_MS;
}

export interface ClusterRetentionRequest {
  readonly runId: string;
  readonly seasonEnd: string;
  /** Last day cleared for working-set removal after checking replay evidence. */
  readonly replaySafeThrough: string;
  readonly apply: boolean;
}

export function retentionBounds(request: ClusterRetentionRequest) {
  if (!/^[1-9]\d{0,18}$/u.test(request.runId) || BigInt(request.runId) > 9223372036854775807n)
    throw new RangeError('Invalid clustering run id');
  const cutoff = afterDay(request.seasonEnd);
  const cleared = afterDay(request.replaySafeThrough);
  if (cleared < cutoff) throw new RangeError('Replay clearance does not cover the season');
  return {
    cutoff: isoFromEpochMs(cutoff),
    notBefore: isoFromEpochMs(Math.max(cutoff + 30 * DAY_MS, cleared)),
  };
}
