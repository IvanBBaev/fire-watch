/**
 * Runtime configuration, read from the environment and nowhere else.
 *
 * Secrets reach this process through the environment (OPERATIONS §8): there is no config
 * file to leak, no default to fall back to, and nothing here ever writes a value into a
 * message. A missing variable is reported by *name* only, and every missing one is
 * reported at once — discovering them one restart at a time, at 03:00, is how a ten-minute
 * outage becomes an hour-long one.
 *
 * `DATABASE_URL` is the same variable dbmate reads, on purpose: the process that applies
 * the migrations and the process that writes rows must not be able to disagree about which
 * database they mean.
 */

import type { LaunchTool } from '@fire-watch/contracts';

import { EFFIS_BASE_URL, GWIS_BASE_URL } from '../adapters/effis/effis-http-client.js';
import { FIRMS_KEYLESS_BASE_URL } from '../adapters/firms/firms-keyless-client.js';
import { ECMWF_BASE_URL } from '../adapters/weather/ecmwf-http-client.js';
import { type ImageryMeterConfig } from '../core/imagery/imagery-meter.js';
import { type Environment, ConfigError, readFlag, readHttpBaseUrl } from './config-values.js';
import {
  type AuthConfig,
  type AlertChannelsConfig,
  type OperatorAlertsConfig,
  readSesFeedbackTopicArn,
  readSelfAddresses,
  readAlertChannels,
  readOperatorAlerts,
  readAuth,
} from './alert-channel-config.js';
import {
  type FirmsMode,
  type LightningConfig,
  readLightning,
  readPollInterval,
  readBaseUrl,
  readFirmsMode,
  refuseKeylessInProduction,
} from './source-config.js';
import {
  ARCGIS_TILE_CEILING_ENV,
  readImageryHandles,
  readImageryCeiling,
  readClientPollInterval,
  readLaunchTools,
  readStaticSnapshotUrl,
  readStateDir,
  readHost,
  readPort,
  readHeartbeatUrl,
  readClientIpHeader,
  readClientIpTrustedPeers,
  readRole,
} from './api-runtime-config.js';

export { type Environment, ConfigError } from './config-values.js';
export {
  type AuthConfig,
  type AuthMailConfig,
  AUTH_ENABLED_ENV,
  type AlertChannelsConfig,
  type WebPushConfig,
  type TelegramConfig,
  type EmailConfig,
} from './alert-channel-config.js';
export {
  type FirmsMode,
  type LightningConfig,
  EUMETSAT_CONSUMER_KEY_ENV,
  EUMETSAT_CONSUMER_SECRET_ENV,
  DEFAULT_POLL_INTERVAL_MS,
  readBaseUrl,
} from './source-config.js';
export {
  ARCGIS_API_KEY_ENV,
  ARCGIS_TILE_URL_ENV,
  ARCGIS_TILE_CEILING_ENV,
  DEFAULT_API_PORT,
  DEFAULT_CLIENT_POLL_INTERVAL_MS,
  readRole,
} from './api-runtime-config.js';

export interface ServerConfig {
  /** `postgres://…`. Carries the password, so it is never logged, only passed. */
  readonly databaseUrl: string;
  /**
   * Which FIRMS adapter the ingest cycle polls through (`FIRE_WATCH_FIRMS_MODE`).
   * `area` is the keyed Area API; `keyless` reads NASA's public regional NRT files and
   * clips them to the polling bbox. Unset, it is `area` when `FIRMS_MAP_KEY` is set at all
   * and `keyless` otherwise — so a developer machine without a key still ingests real data.
   * `keyless` is refused when `FIRE_WATCH_ENVIRONMENT=production` (F9 ruling 2026-10-30).
   */
  readonly firmsMode: FirmsMode;
  /**
   * The FIRMS Area API key. Travels as a URL path segment — see the client adapter.
   * Required in `area` mode; `null` in `keyless` mode, which has no key to hold.
   */
  readonly firmsMapKey: string | null;
  /**
   * Where the Area API lives. Overridable so a drill or a smoke test can point the same
   * binary at a stub; production leaves it unset, and the logged config says which it was.
   */
  readonly firmsBaseUrl: string;
  /** Where the keyless regional files live (`FIRE_WATCH_FIRMS_KEYLESS_BASE_URL`). */
  readonly firmsKeylessBaseUrl: string;
  /**
   * The role the connection assumes after connecting. `fire_watch_app` is NOLOGIN and
   * holds only INSERT on the archive, so assuming it is what makes append-only a property
   * of the connection rather than a promise made by the code.
   */
  readonly databaseRole: string;
  /** Distinguishes this process in `pg_stat_activity` when a query has to be hunted down. */
  readonly applicationName: string;
  /** How often the worker polls. Ignored by the one-shot CLI, which runs a single cycle. */
  readonly pollIntervalMs: number;
  /** Where the probe surface listens (OPERATIONS §2). Ignored by the worker. */
  readonly apiPort: number;
  /**
   * Loopback by default: the API is reached through the reverse proxy, and a health
   * endpoint bound to `0.0.0.0` on a VM with a public address is a health endpoint the
   * whole internet can rate-limit us on.
   */
  readonly apiHost: string;
  /**
   * The request header our own edge *overwrites* with the real client IP (for Cloudflare,
   * `cf-connecting-ip`), lowercased, or `undefined` when callers reach the port directly.
   * The rate limiter keys on it. Safe only because the deployment's firewall lets nothing
   * but that edge reach the port — a header the wider internet can send is a rate-limit
   * key the caller picks.
   */
  readonly apiClientIpHeader: string | undefined;
  /** CIDR ranges of the peers that header is believed from; empty without a header. */
  readonly apiClientIpTrustedPeers: readonly string[];
  /** Public addresses owned by this deployment, never webhook targets. */
  readonly webhookSelfAddresses?: readonly string[];
  /**
   * The healthchecks.io ping base URL — validated and normalized (trailing slashes
   * stripped) by the heartbeat adapter's own gate, so a value that boots is exactly a
   * value the adapter can use — or `null` when this deployment has no dead-man's switch
   * (a developer box). A **secret** — never logged, only passed (OPERATIONS §3).
   */
  readonly heartbeatPingBaseUrl: string | null;
  /**
   * Where the context refresh jobs (C4) keep payloads and feed-status rows — the
   * directory the EFFIS proxy route serves `current.*` from. Absolute, because it is
   * shared between the worker (writes) and the API process (reads) and a relative path
   * would mean "wherever each process happened to start". `null` on a developer box:
   * the refresh loops simply do not run, and the health endpoint does not claim their
   * rows — absent budget-tracked work, not permanently-warn budget-tracked work.
   */
  readonly stateDir: string | null;
  /** Overridable so a smoke test can point the refresh at a stub; production leaves it unset. */
  readonly effisBaseUrl: string;
  /** The GWIS mapserver (V2-B1 FWI forecast days and the per-point FWI lookup). */
  readonly gwisBaseUrl: string;
  readonly ecmwfBaseUrl: string;
  /**
   * The alert providers this deployment can reach. Each is `null` when its variables are
   * absent, and a channel with no provider is simply not wired — a developer box, or
   * A8's shadow season, sends nothing and says so in the logged config. The **values**
   * are tier-0 secrets (OPERATIONS §3): the VAPID private key alone can impersonate us
   * to every subscriber, the bot token can post as the bot, the AWS key can spend.
   */
  readonly alertChannels: AlertChannelsConfig;
  /** The operator's own bot and chat, for the delivery canary (J1). A secret, like the rest. */
  readonly operatorAlerts?: OperatorAlertsConfig | null;
  /**
   * Whether the worker runs the alert dispatch job (H4). Off unless set to exactly `true`:
   * turning it on is the moment real messages start leaving, and a flag that defaults to
   * sending is one a fresh host enables by accident. Enabling it without
   * {@link stateDir} is refused at start-up, because the kill switch lives there.
   */
  readonly alertDispatchEnabled: boolean;
  /**
   * The operator kill for the SSE tier (ADR-003 D1 "server-side transport control"):
   * `false` makes `/api/v1/client-config` say `poll` for everyone and the stream refuse
   * every connect, whatever the load says. The edge holds the document for 30 s and the
   * process restarts in seconds, so an environment change is as fast as a live toggle.
   */
  readonly sseEnabled: boolean;
  /**
   * The cadence `/api/v1/client-config` tells the fleet to poll the snapshot at. Bounded
   * to what the web client's reader accepts, because a value it ignores is a fleet that
   * silently keeps its build-time cadence.
   */
  readonly clientPollIntervalMs: number;
  /**
   * The public CDN URL of the static snapshot copy (ADR-003 A1.2), handed to the fleet
   * verbatim, or `null` when there is none yet. Not a secret — every client is told it.
   */
  readonly staticSnapshotUrl: string | null;
  /**
   * Tools hidden at launch that every client should show (R5-UX-6), comma-separated in
   * FIRE_WATCH_LAUNCH_TOOLS. Empty is the launch list; adding or removing one needs a
   * restart of the API, not a web release.
   */
  readonly launchTools: readonly LaunchTool[];
  /**
   * The static hot-source mask the scorer's §3.6 override reads (TASKS F16,
   * `FIRE_WATCH_STATIC_SOURCES`), or `null` for the copy in the repo
   * (`web/src/assets/geodata/static-sources.json`), which is the one the web draws. A
   * deployment that moves the file points here; a missing or malformed file fails boot.
   */
  readonly staticSourcesPath: string | null;
  /**
   * The imagery tripwire's inputs (ADR-001 A1.3/A2.3, TASKS G6):
   *
   *   FIRE_WATCH_ARCGIS_API_KEY            the ArcGIS Location Platform client key
   *   FIRE_WATCH_ARCGIS_IMAGERY_TILE_URL   the https raster tile template, `{z}`/`{y}`/`{x}`
   *   FIRE_WATCH_ARCGIS_TILE_CEILING       tiles per quota period at which imagery turns off
   *
   * The key and the template come together or not at all, and there is no default
   * template: which ArcGIS endpoint serves World Imagery to this account is part of
   * provisioning the key, and a guessed URL would be a toggle that shows broken tiles.
   * Neither set means imagery does not exist. The key is handed to every browser that is
   * offered imagery (it is a referrer-restricted client key), but it is still a credential
   * that spends quota, so it is never logged.
   *
   * The ceiling is the founder decision A2.3 leaves open. Unset is valid and means
   * *unarmed*: imagery stays off until someone chooses a number. Set means an integer
   * strictly below the 2M free tier. The requirement for {@link stateDir} is checked where
   * the meter is built (`imagery-config.ts`), not here, because only the API process runs it.
   */
  readonly imagery: ImageryMeterConfig;
  /**
   * First-party sign-in (TASKS I1): whether the API registers `/api/v1/auth/*`, and the
   * sender it mails magic links from.
   *
   *   FIRE_WATCH_AUTH_ENABLED           `true` registers the routes; off unless set
   *   FIRE_WATCH_AUTH_MAIL_FROM         the verified sender of sign-in mail
   *   FIRE_WATCH_AUTH_MAIL_DOMAIN       the auth-mail subdomain the sender must sit on
   *   FIRE_WATCH_AUTH_LANDING_URL       the https page a link opens; the token rides its fragment
   *                                     (canonically `https://<host>/sign-in/continue`)
   *   FIRE_WATCH_AUTH_ALLOWED_ORIGINS   comma-separated exact origins the web app is served from
   *
   * None of the four has a default: the sender, the subdomain and the landing page are the
   * founder's choice, and a guessed value would be mail from an address nobody verified or a
   * link to a page that does not exist. The four come together or not at all. Enabling
   * sign-in without them — or without the `FIRE_WATCH_SES_*` credentials the mailer reuses,
   * or with an SES region outside the EU — is refused at start-up, by name.
   */
  readonly auth: AuthConfig;
  /**
   * The F18 lightning context layer (DATA-SOURCES §F18): the EUMETSAT Data Store
   * credentials the worker fetches MTG LI LFL products with.
   *
   *   EUMETSAT_CONSUMER_KEY        the API key pair's key (EUMETSAT API key page)
   *   EUMETSAT_CONSUMER_SECRET     its secret
   *   FIRE_WATCH_EUMETSAT_BASE_URL overridable for a smoke stub; production leaves it unset
   *
   * `null` when neither is set: the layer does not exist, the route answers 503, and
   * nothing is fetched. The two come together or not at all, and credentials without
   * {@link stateDir} are refused at start-up (the job has nowhere to keep the six hours).
   * The pair is a credential and is never logged.
   */
  readonly lightning: LightningConfig | null;
  /**
   * The SNS topic SES bounce and complaint feedback is published to (TASKS H5 follow-up,
   * `FIRE_WATCH_SES_FEEDBACK_TOPIC_ARN`), or `null` when there is none. Set, the API
   * registers `POST /api/v1/hooks/ses-feedback` and accepts only SNS messages signed by AWS
   * *for this topic* — the ARN is the one value that ties a validly signed message to us,
   * since anyone can create an SNS topic and point it at a public URL. Unset, the route does
   * not exist (404). Standard topics only: SES cannot publish to a FIFO topic. Not a secret
   * (an ARN grants nothing), so it is logged.
   */
  readonly sesFeedbackTopicArn: string | null;
}

export function loadWorkerConfig(env: Environment): ServerConfig {
  const config = loadConfig(env, 'fire-watch-worker');
  if (
    env['FIRE_WATCH_ENVIRONMENT']?.trim().toLowerCase() === 'production' &&
    config.heartbeatPingBaseUrl === null
  ) {
    throw new ConfigError('FIRE_WATCH_HEARTBEAT_URL is required for the production worker');
  }
  return config;
}

export function loadConfig(env: Environment, applicationName = 'fire-watch'): ServerConfig {
  const missing: string[] = [];

  const required = (name: string): string => {
    const value = env[name]?.trim();
    if (value === undefined || value === '') {
      missing.push(name);
      return '';
    }
    return value;
  };

  const databaseUrl = required('DATABASE_URL');
  const firmsMode = readFirmsMode(env['FIRE_WATCH_FIRMS_MODE'], env['FIRMS_MAP_KEY']);
  const firmsMapKey = firmsMode === 'area' ? required('FIRMS_MAP_KEY') : null;
  refuseKeylessInProduction(firmsMode, env['FIRE_WATCH_ENVIRONMENT']);

  if (missing.length > 0) {
    throw new ConfigError(
      `missing required environment variable(s): ${missing.join(', ')}. ` +
        'They are supplied by the VM env file, not by a file in the repository.',
    );
  }

  // Refused on *presence*, whatever the value. Both of its settings keyed the rate limiter
  // on a value an attacker could choose (client-written X-Forwarded-For) or share (the
  // proxy's socket address) — and a security-relevant variable that is silently ignored
  // looks exactly like one that works.
  if (env['FIRE_WATCH_TRUST_PROXY'] !== undefined) {
    throw new ConfigError(
      'FIRE_WATCH_TRUST_PROXY has been replaced by FIRE_WATCH_CLIENT_IP_HEADER ' +
        '(the header the edge overwrites with the real client IP); remove it from the environment.',
    );
  }

  return {
    databaseUrl,
    firmsMode,
    firmsMapKey,
    firmsBaseUrl: readBaseUrl(env['FIRMS_BASE_URL']?.trim()),
    firmsKeylessBaseUrl: readHttpBaseUrl(
      env['FIRE_WATCH_FIRMS_KEYLESS_BASE_URL']?.trim(),
      'FIRE_WATCH_FIRMS_KEYLESS_BASE_URL',
      FIRMS_KEYLESS_BASE_URL,
    ),
    databaseRole: readRole(env['FIRE_WATCH_DB_ROLE']?.trim()),
    applicationName,
    pollIntervalMs: readPollInterval(env['FIRE_WATCH_POLL_INTERVAL_MS']?.trim()),
    apiPort: readPort(env['FIRE_WATCH_API_PORT']?.trim()),
    apiHost: readHost(env['FIRE_WATCH_API_HOST']?.trim()),
    webhookSelfAddresses: readSelfAddresses(env['FIRE_WATCH_SELF_ADDRESSES']),
    apiClientIpHeader: readClientIpHeader(env['FIRE_WATCH_CLIENT_IP_HEADER']),
    apiClientIpTrustedPeers: readClientIpTrustedPeers(
      env['FIRE_WATCH_CLIENT_IP_TRUSTED_PEERS'],
      readClientIpHeader(env['FIRE_WATCH_CLIENT_IP_HEADER']),
    ),
    heartbeatPingBaseUrl: readHeartbeatUrl(env['FIRE_WATCH_HEARTBEAT_URL']?.trim()),
    stateDir: readStateDir(env['FIRE_WATCH_STATE_DIR']?.trim()),
    effisBaseUrl: readHttpBaseUrl(
      env['FIRE_WATCH_EFFIS_BASE_URL']?.trim(),
      'FIRE_WATCH_EFFIS_BASE_URL',
      EFFIS_BASE_URL,
    ),
    gwisBaseUrl: readHttpBaseUrl(
      env['FIRE_WATCH_GWIS_BASE_URL']?.trim(),
      'FIRE_WATCH_GWIS_BASE_URL',
      GWIS_BASE_URL,
    ),
    ecmwfBaseUrl: readHttpBaseUrl(
      env['FIRE_WATCH_ECMWF_BASE_URL']?.trim(),
      'FIRE_WATCH_ECMWF_BASE_URL',
      ECMWF_BASE_URL,
    ),
    alertChannels: readAlertChannels(env),
    operatorAlerts: readOperatorAlerts(env),
    alertDispatchEnabled: readFlag(
      env['FIRE_WATCH_ALERT_DISPATCH_ENABLED']?.trim(),
      'FIRE_WATCH_ALERT_DISPATCH_ENABLED',
      false,
    ),
    sseEnabled: readFlag(env['FIRE_WATCH_SSE_ENABLED']?.trim(), 'FIRE_WATCH_SSE_ENABLED', true),
    clientPollIntervalMs: readClientPollInterval(env['FIRE_WATCH_CLIENT_POLL_INTERVAL_MS']?.trim()),
    staticSnapshotUrl: readStaticSnapshotUrl(env['FIRE_WATCH_STATIC_SNAPSHOT_URL']?.trim()),
    launchTools: readLaunchTools(env['FIRE_WATCH_LAUNCH_TOOLS']),
    staticSourcesPath: env['FIRE_WATCH_STATIC_SOURCES']?.trim() || null,
    imagery: {
      handles: readImageryHandles(env),
      ceilingTiles: readImageryCeiling(env[ARCGIS_TILE_CEILING_ENV]?.trim()),
    },
    auth: readAuth(env),
    lightning: readLightning(env),
    sesFeedbackTopicArn: readSesFeedbackTopicArn(env['FIRE_WATCH_SES_FEEDBACK_TOPIC_ARN']?.trim()),
  };
}

/**
 * A description safe to log. It exists so that "which database am I actually pointed at"
 * is answerable from the logs without the password ever being in them — and so that
 * nobody is tempted to log the config object itself to find out.
 */
export function describeConfig(config: ServerConfig): Record<string, string> {
  return {
    application_name: config.applicationName,
    database: redactUrl(config.databaseUrl),
    database_role: config.databaseRole,
    firms_mode: config.firmsMode,
    firms_map_key:
      config.firmsMapKey === null
        ? '<not configured>'
        : `<${String(config.firmsMapKey.length)} characters>`,
    firms_base_url:
      config.firmsMode === 'keyless' ? config.firmsKeylessBaseUrl : config.firmsBaseUrl,
    poll_interval_ms: String(config.pollIntervalMs),
    api_listen: `${config.apiHost}:${String(config.apiPort)}`,
    // The header *name* is configuration worth logging; the addresses it will carry are not.
    client_ip_header: config.apiClientIpHeader ?? '<not configured>',
    client_ip_trusted_peers: config.apiClientIpTrustedPeers.join(',') || '<not configured>',
    // Whether, never which: the URL is the credential, so even its host is withheld.
    heartbeat: config.heartbeatPingBaseUrl === null ? '<not configured>' : '<configured>',
    // Not secrets — a path and two open endpoints — and exactly what "why is the map's
    // FWI layer stale" needs answered from the logs.
    state_dir: config.stateDir ?? '<not configured>',
    effis_base_url: config.effisBaseUrl,
    gwis_base_url: config.gwisBaseUrl,
    ecmwf_base_url: config.ecmwfBaseUrl,
    // Whether each channel has a provider — the question "why did nothing go out" starts
    // with. The public key is the one value here that is public, and it is what the
    // subscribe route hands every browser, so it is worth having next to the answer.
    push_channel:
      config.alertChannels.webPush === null
        ? '<not configured>'
        : `<configured, public key ${config.alertChannels.webPush.publicKey}>`,
    telegram_channel: config.alertChannels.telegram === null ? '<not configured>' : '<configured>',
    operator_channel: config.operatorAlerts == null ? '<not configured>' : '<configured>',
    email_channel:
      config.alertChannels.email === null
        ? '<not configured>'
        : `<configured, ${config.alertChannels.email.region}, from ${config.alertChannels.email.fromAddress}>`,
    alert_dispatch_enabled: String(config.alertDispatchEnabled),
    // The fleet-control inputs: the first question after "why is everyone polling".
    sse_enabled: String(config.sseEnabled),
    client_poll_interval_ms: String(config.clientPollIntervalMs),
    static_snapshot_url: config.staticSnapshotUrl ?? '<not configured>',
    launch_tools: config.launchTools.join(',') || '<none>',
    static_sources: config.staticSourcesPath ?? '<repo copy>',
    // Whether a key is set, never the key; the template is not secret (the key travels
    // separately) and is what "why are the imagery tiles broken" needs answered.
    imagery_key: config.imagery.handles === null ? '<not configured>' : '<configured>',
    imagery_tile_url: config.imagery.handles?.tile_url_template ?? '<not configured>',
    imagery_ceiling_tiles:
      config.imagery.ceilingTiles === null ? '<unarmed>' : String(config.imagery.ceilingTiles),
    // The sender, the landing page and the origins are public by construction (every
    // sign-in mail shows the first two); the credentials are the email channel's, withheld.
    auth_enabled: String(config.auth.enabled),
    auth_mail: config.auth.enabled
      ? `<configured, ${config.auth.ses.region}, from ${config.auth.fromAddress}, landing ${config.auth.landingUrl}>`
      : '<not enabled>',
    auth_allowed_origins: config.auth.enabled
      ? config.auth.allowedOrigins.join(',')
      : '<not enabled>',
    // Whether, never which: the key pair is a credential. The base URL is an open endpoint.
    lightning:
      config.lightning === null ? '<not configured>' : `<configured, ${config.lightning.baseUrl}>`,
    // Not a secret: an ARN grants nothing, and it is what "why is no feedback arriving" needs.
    ses_feedback_topic: config.sesFeedbackTopicArn ?? '<not configured>',
  };
}

function redactUrl(databaseUrl: string): string {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    // Unparseable is still not printable: it may be a DSN with `password=` in it.
    return '<unparseable DATABASE_URL>';
  }
  const user = url.username === '' ? '' : `${url.username}@`;
  return `${url.protocol}//${user}${url.host}${url.pathname}`;
}
