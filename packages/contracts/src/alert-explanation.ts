/**
 * One code per reachable `(outcome, reason)` branch of `decideAlert`, and the only
 * vocabulary the renderer is given. Stable: a code is a catalog key, so renaming one is
 * a copy change with a lint run behind it, not a refactor.
 */
export const EXPLANATION_CODES = [
  'sent_first_alert',
  'sent_ladder_step',
  'deferred_digest_floor',
  'deferred_suppression_window',
  'deferred_stale_trigger',
  'deferred_quiet_hours',
  'seeded_pre_existing_event',
  'suppressed_quarantined_batch',
  'suppressed_invalidated',
  'suppressed_geo_only',
  'suppressed_insufficient_persistence',
  'suppressed_below_zone_threshold',
  'suppressed_cooldown',
  'suppressed_pre_existing_event',
  'suppressed_no_new_ladder_step',
  'suppressed_nearer_zone',
] as const;
export type ExplanationCode = (typeof EXPLANATION_CODES)[number];

export const ZONE_CHOICES_PATH = '/api/zones/choices';
export const EXPLANATION_PATH = '/api/zones/:zoneId/events/:publicId/explanation';
