/**
 * Shared vocabulary and rules, imported verbatim by server and web (ADR-005 D3).
 *
 * Everything exported here is platform-neutral. Node-only helpers — currently the
 * `detection_uid` hash — live in `@fire-watch/contracts/node`.
 */

export { utcDayStartMs } from './utc-day.js';

export {
  DETECTION_SOURCE_VERSION,
  LIVE_SOURCE_IDS,
  RESERVED_SOURCE_IDS,
  SOURCE_IDS,
  SOURCE_REGISTRY,
  SOURCE_REGISTRY_VERSION,
  activeSources,
  assertSourceId,
  expectedOverpassSources,
  isLiveSourceId,
  requireLiveSourceId,
  isSourceId,
  type LiveSourceId,
  type ProductTier,
  type ReservedSourceId,
  type SourceId,
  type SourceRegistryEntry,
  type SourceStatus,
} from './sources.js';

export {
  CURATED_LIFECYCLE_STATES,
  LIFECYCLE_STATES,
  MACHINE_LIFECYCLE_STATES,
  RELATION_KINDS,
  SCORE_BUCKETS,
  SCORE_BUCKET_FLOOR,
  assertLifecycleState,
  isCuratedLifecycleState,
  isLifecycleState,
  isRelationKind,
  scoreBucket,
  type CuratedLifecycleState,
  type LifecycleState,
  type MachineLifecycleState,
  type RelationKind,
  type ScoreBucket,
} from './lifecycle.js';

export {
  canonicalAcqTsIso,
  canonicalAcqTsIsoFromInstant,
  canonicalDegrees,
  detectionUidPreimage,
  type DetectionUidParts,
} from './detection-uid.js';

export {
  BUDGETED_JOB_IDS,
  FRESHNESS_STATES,
  FRESHNESS_STATUSES,
  HEARTBEAT_JOB_IDS,
  MONITORED_FEED_IDS,
  MONITORED_SOURCE_IDS,
  SNAPSHOT_PUSH_WARN_SECONDS,
  UNREGISTERED_FEED_IDS,
  isMonitoredFeedId,
  isMonitoredSourceId,
  type BudgetedJobId,
  type FreshnessReport,
  type FreshnessRow,
  type FreshnessRowId,
  type FreshnessState,
  type FreshnessStatus,
  type HeartbeatJobId,
  type MonitoredFeedId,
  type MonitoredSourceId,
} from './freshness.js';

export {
  CREDITS,
  CREDIT_SURFACE_OWNER,
  MAP_CORNER_LINE,
  PRODUCT_PLACEHOLDER,
  YEAR_PLACEHOLDER,
  assertableCredits,
  assertedText,
  attributionGaps,
  creditsFor,
  ecmwfComponents,
  renderCredit,
  renderMapCornerLine,
  type AttributionGap,
  type Credit,
  type CreditCondition,
  type CreditSurface,
  type CreditSurfaceOwner,
  type CreditSurfacesOf,
  type RenderContext,
  type RenderedAttribution,
} from './credits.js';

export { CREDIT_PROVENANCE, creditSource, type CreditProvenance } from './credit-provenance.js';

export {
  CLIENT_POLL_INTERVAL_MAX_MS,
  CLIENT_POLL_INTERVAL_MIN_MS,
  CLIENT_TRANSPORTS,
  IMAGERY_API_KEY_MAX_LENGTH,
  IMAGERY_TILE_PLACEHOLDERS,
  isClientImageryBlock,
  isClientTransport,
  isImageryApiKey,
  isImageryTileUrlTemplate,
  type ClientConfigDocument,
  type ClientImageryBlock,
  type ClientTransport,
} from './client-config.js';

export {
  ALERT_VOICES,
  FOOTER_REQUIREMENTS,
  FOOTER_RULE_IDS,
  FROZEN_HONEST_COPY,
  NEVER_SEND_RULES,
  NEVER_SEND_RULE_IDS,
  NeverSendError,
  RULE_EXEMPTIONS,
  assertSendable,
  lintAlert,
  lintAlertFooter,
  lintAlertText,
  type AlertLintRuleId,
  type AlertVoice,
  type FooterRequirement,
  type FooterRuleId,
  type LintableAlert,
  type NeverSendContext,
  type NeverSendRule,
  type NeverSendRuleId,
  type NeverSendViolation,
  type QuotedSource,
  type RuleExemption,
} from './never-send.js';

export {
  PROBLEM_CODES,
  PROBLEM_CODE_MEMBER,
  isProblemCode,
  type ProblemCode,
} from './problem-codes.js';
export {
  EMPTY_STATIC_SOURCE_MASK,
  GRID_DEG,
  MAX_LOOKUP_RADIUS_M,
  STATIC_SOURCE_CAVEAT,
  STATIC_SOURCE_FORMAT,
  STATIC_SOURCE_KINDS,
  STATIC_SOURCE_METRIC,
  StaticSourceFormatError,
  nearestStaticSource,
  parseStaticSourceMask,
  pointInRing,
  staticSourceDistanceM,
  staticSourcesWithin,
  type LocalPlaneMetric,
  type LonLat,
  type StaticSource,
  type StaticSourceHit,
  type StaticSourceKind,
  type StaticSourceMask,
} from './static-sources.js';

export {
  CORRECTION_TEXT_MAX_LENGTH,
  CURATED_STATEMENT_TYPES,
  EVENT_ID_MAX_LENGTH,
  JUSTIFICATION_MAX_LENGTH,
  OFFICIAL_SOURCE_TIERS,
  PUBLISHABLE_SOURCE_TIERS,
  SOURCE_REFERENCE_MAX_LENGTH,
  SOURCE_TIERS,
  STATEMENT_ISSUES,
  TWO_SOURCE_EXCEPTIONS,
  isCuratedStatementType,
  isSourceTier,
  isSourceUrl,
  statementProvenance,
  type StatementProvenance,
  isTwoSourceException,
  parseCuratedStatementDraft,
  publicViewOf,
  validateCuratedStatement,
  type CuratedStatementDraft,
  type CuratedStatementType,
  type PublicStatementView,
  type SourceTier,
  type StatementIssue,
  type StatementSource,
  type TwoSourceException,
} from './curated-statement.js';

export {
  CEMS_ACTIVATION_PAGE_BASE,
  CEMS_AOI_STATUSES,
  CEMS_CITATION_GUIDELINES_URL,
  CEMS_CODE_RE,
  CEMS_MATCH,
  CEMS_OVERLAY_SCHEMA_VERSION,
  cemsActivationCitation,
  cemsActivationUrl,
  isCemsInstant,
  matchCemsActivations,
  parseCemsOverlay,
  type CemsActivation,
  type CemsAoiStatus,
  type CemsBox,
  type CemsMatchEvent,
  type CemsMatchRules,
  type CemsOverlayAttribution,
  type CemsOverlayBody,
} from './cems.js';

export {
  ACCOUNT_PREFERENCES_MAX_BYTES,
  ACCOUNT_PREFERENCES_SCHEMA,
  ACCOUNT_PREFERENCE_FIELDS,
  ACCOUNT_PREFERENCE_LOCALES,
  ACCOUNT_PREFERENCE_OVERLAYS_MAX,
  ACCOUNT_PREFERENCE_THEMES,
  ACCOUNT_PREFERENCE_TOKEN,
  EMPTY_ACCOUNT_PREFERENCES,
  accountPreferencesSize,
  parseAccountPreferencesDocument,
  parsePreferencesEtag,
  preferencesEtag,
  type AccountPreferenceField,
  type AccountPreferenceLocale,
  type AccountPreferenceTheme,
  type AccountPreferences,
  type AccountPreferencesDocument,
  type AccountPreferencesIssue,
  type AccountPreferencesParse,
  type AccountPreferencesState,
} from './account-preferences.js';

export {
  DEFAULT_REPLAY_WINDOW_SECONDS,
  WEBHOOK_HAZARD,
  WEBHOOK_PAYLOAD_TYPES,
  WEBHOOK_PAYLOAD_VERSION,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_SIGNATURE_SCHEME,
  formatWebhookSignatureHeader,
  isWithinReplayWindow,
  parseWebhookSignatureHeader,
  webhookSignedContent,
  type ParsedWebhookSignature,
  type WebhookAlert,
  type WebhookAlertPayload,
  type WebhookAttribution,
  type WebhookEvent,
  type WebhookPayload,
  type WebhookPayloadType,
  type WebhookPingPayload,
} from './webhook.js';

// V3-P3
export {
  OUTLINE_SERIES_SCHEMA_VERSION,
  OUTLINE_SERIES_URL_TEMPLATE,
  outlineSeriesUrl,
  parseOutlineSeries,
  type OutlineSeriesAttribution,
  type OutlineSeriesDocument,
  type OutlineSeriesPointWire,
} from './outline-series.js';

export {
  EXPLANATION_CODES,
  type ExplanationCode,
  ZONE_CHOICES_PATH,
  EXPLANATION_PATH,
} from './alert-explanation.js';

export { isWindGrid, type WindGrid } from './wind-grid.js';
export { windRunMs, matchesWindStep } from './wind-time.js';
