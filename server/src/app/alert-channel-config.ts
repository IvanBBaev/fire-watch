import { isIP } from 'node:net';
import {
  type Environment,
  ConfigError,
  readFlag,
  parseUrlOrNull,
  readGroup,
} from './config-values.js';

/** Sign-in is off, or on with everything its mailer and routes need. */
export type AuthConfig =
  { readonly enabled: false } | ({ readonly enabled: true } & AuthMailConfig);

export interface AuthMailConfig {
  readonly fromAddress: string;
  /** Lower-cased; `fromAddress` is on exactly this domain. */
  readonly mailDomain: string;
  /** Absolute https URL with no fragment; the link is this plus `#token=…`. */
  readonly landingUrl: string;
  /** Exact `scheme://host[:port]` origins; the landing URL's origin is one of them. */
  readonly allowedOrigins: readonly string[];
  /** The SES credentials and region, shared with the email alert channel; EU region only. */
  readonly ses: EmailConfig;
}

export const AUTH_ENABLED_ENV = 'FIRE_WATCH_AUTH_ENABLED';

export interface AlertChannelsConfig {
  readonly webPush: WebPushConfig | null;
  readonly telegram: TelegramConfig | null;
  readonly email: EmailConfig | null;
}

export interface WebPushConfig {
  /** Raw base64url P-256 point; what the client subscribes with. Not a secret. */
  readonly publicKey: string;
  /** Raw base64url P-256 scalar. Rotating it invalidates every subscription. */
  readonly privateKey: string;
  /** `mailto:` or `https:` contact for the push services (RFC 8292 §2.1). */
  readonly subject: string;
}

export interface TelegramConfig {
  readonly botToken: string;
}

/** The operator bot and its chat (GP-20): the canary's destination, never a user's. */
export interface OperatorAlertsConfig {
  readonly botToken: string;
  readonly chatId: string;
}

export interface EmailConfig {
  readonly region: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly fromAddress: string;
  /** SES configuration set for bounce/complaint events, or `null` for the account default. */
  readonly configurationSetName: string | null;
}

/**
 * `arn:<partition>:sns:<region>:<12-digit account>:<topic>` — a standard topic's name is
 * 1–256 letters, digits, hyphens and underscores, so a `.fifo` name (which SES cannot
 * publish to) is refused here rather than by a route that would never hear anything.
 */
const SNS_TOPIC_ARN_RE =
  /^arn:aws(?:-[a-z]+)*:sns:[a-z]{2}(?:-[a-z]+)+-\d:\d{12}:[A-Za-z0-9_-]{1,256}$/u;

export function readSesFeedbackTopicArn(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  if (!SNS_TOPIC_ARN_RE.test(raw)) {
    throw new ConfigError(
      'FIRE_WATCH_SES_FEEDBACK_TOPIC_ARN is not a standard SNS topic ARN ' +
        '(arn:aws:sns:<region>:<account id>:<topic name>).',
    );
  }
  return raw;
}

const WEB_PUSH_VARIABLES = [
  'FIRE_WATCH_VAPID_PUBLIC_KEY',
  'FIRE_WATCH_VAPID_PRIVATE_KEY',
  'FIRE_WATCH_VAPID_SUBJECT',
] as const;
const TELEGRAM_VARIABLES = ['FIRE_WATCH_TELEGRAM_BOT_TOKEN'] as const;
const OPERATOR_VARIABLES = [
  'FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN',
  'FIRE_WATCH_OPERATOR_TELEGRAM_CHAT_ID',
] as const;
const EMAIL_VARIABLES = [
  'FIRE_WATCH_SES_REGION',
  'FIRE_WATCH_SES_ACCESS_KEY_ID',
  'FIRE_WATCH_SES_SECRET_ACCESS_KEY',
  'FIRE_WATCH_SES_FROM_ADDRESS',
] as const;

/**
 * Both variables or neither. The user bot's token is refused: OPERATIONS §3 rule 3 keeps the
 * operator bot separate so that a revoked or throttled user bot cannot silence the pager.
 */
export function readOperatorAlerts(env: Environment): OperatorAlertsConfig | null {
  const group = readGroup(env, OPERATOR_VARIABLES);
  if (group === null) return null;
  const botToken = group.FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN;
  const chatId = group.FIRE_WATCH_OPERATOR_TELEGRAM_CHAT_ID;
  if (botToken === env['FIRE_WATCH_TELEGRAM_BOT_TOKEN']?.trim()) {
    throw new ConfigError(
      'FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN must not be the user bot of ' +
        'FIRE_WATCH_TELEGRAM_BOT_TOKEN; the operator channel is a separate bot.',
    );
  }
  if (!/^-?[1-9]\d{0,19}$/.test(chatId)) {
    throw new ConfigError('FIRE_WATCH_OPERATOR_TELEGRAM_CHAT_ID must be an integer chat id');
  }
  return { botToken, chatId };
}

export function readSelfAddresses(raw: string | undefined): readonly string[] {
  if (!raw?.trim()) return [];
  const addresses = raw.split(',').map((value) => value.trim());
  if (addresses.some((ip) => ip.includes('%') || isIP(ip) === 0)) {
    throw new ConfigError('FIRE_WATCH_SELF_ADDRESSES must contain comma-separated IP addresses');
  }
  return addresses;
}

/**
 * A provider is configured by all of its variables or by none of them. Half a provider —
 * a public key with no private key, a region with no credentials — is refused by name,
 * because "set two of three and the channel silently stays off" is how a season starts
 * with no push at all and nobody notices until the first fire.
 *
 * Only presence is checked here. The *shape* of each value (is that a P-256 point, does
 * the public key belong to the private key, is that a bot token) is the adapter's own
 * gate, run when the channel is built in `alert-wiring.ts`; a copy of it here would be
 * a weaker copy, for the reason `readHeartbeatUrl` gives.
 */
export function readAlertChannels(env: Environment): AlertChannelsConfig {
  const webPush = readGroup(env, WEB_PUSH_VARIABLES);
  const telegram = readGroup(env, TELEGRAM_VARIABLES);
  const email = readGroup(env, EMAIL_VARIABLES);
  const configurationSet = env['FIRE_WATCH_SES_CONFIGURATION_SET']?.trim();
  if (email === null && configurationSet !== undefined && configurationSet !== '') {
    throw new ConfigError(
      'FIRE_WATCH_SES_CONFIGURATION_SET is set but the SES channel is not configured; ' +
        `set ${EMAIL_VARIABLES.join(', ')} or remove it.`,
    );
  }
  return {
    webPush:
      webPush === null
        ? null
        : {
            publicKey: webPush.FIRE_WATCH_VAPID_PUBLIC_KEY,
            privateKey: webPush.FIRE_WATCH_VAPID_PRIVATE_KEY,
            subject: webPush.FIRE_WATCH_VAPID_SUBJECT,
          },
    telegram: telegram === null ? null : { botToken: telegram.FIRE_WATCH_TELEGRAM_BOT_TOKEN },
    email:
      email === null
        ? null
        : {
            region: email.FIRE_WATCH_SES_REGION,
            accessKeyId: email.FIRE_WATCH_SES_ACCESS_KEY_ID,
            secretAccessKey: email.FIRE_WATCH_SES_SECRET_ACCESS_KEY,
            fromAddress: email.FIRE_WATCH_SES_FROM_ADDRESS,
            configurationSetName:
              configurationSet === undefined || configurationSet === '' ? null : configurationSet,
          },
  };
}

const AUTH_MAIL_VARIABLES = [
  'FIRE_WATCH_AUTH_MAIL_FROM',
  'FIRE_WATCH_AUTH_MAIL_DOMAIN',
  'FIRE_WATCH_AUTH_LANDING_URL',
  'FIRE_WATCH_AUTH_ALLOWED_ORIGINS',
] as const;

/** The SES regions that are in the EU all start `eu-` (EXTERNAL-ACCOUNTS row 20). */
const EU_SES_REGION_RE = /^eu-[a-z]+-\d$/;

/**
 * Off unless {@link AUTH_ENABLED_ENV} is exactly `true`. The mail group is all-or-none
 * whatever the flag says, like every other group; its shapes, the SES credentials and the
 * EU region are checked only when the flag is on, because only then is anything mailed.
 * No value is ever quoted back except the non-secret ones (a URL, an origin, a region).
 */
export function readAuth(env: Environment): AuthConfig {
  const enabled = readFlag(env[AUTH_ENABLED_ENV]?.trim(), AUTH_ENABLED_ENV, false);
  let group: Readonly<Record<(typeof AUTH_MAIL_VARIABLES)[number], string>> | null;
  try {
    group = readGroup(env, AUTH_MAIL_VARIABLES);
  } catch (error) {
    if (!enabled) throw error;
    throw new ConfigError(`${AUTH_ENABLED_ENV} is true but ${(error as Error).message}`);
  }
  if (!enabled) return { enabled: false };

  const ses = readGroup(env, EMAIL_VARIABLES);
  const missing = [
    ...(group === null ? AUTH_MAIL_VARIABLES : []),
    ...(ses === null ? EMAIL_VARIABLES : []),
  ];
  if (group === null || ses === null) {
    throw new ConfigError(
      `${AUTH_ENABLED_ENV} is true but the sign-in mailer is not configured; ` +
        `missing: ${missing.join(', ')}. These have no defaults: the sender, its subdomain ` +
        'and the landing page are chosen when the auth-mail domain is provisioned.',
    );
  }

  const region = ses.FIRE_WATCH_SES_REGION;
  if (!EU_SES_REGION_RE.test(region)) {
    throw new ConfigError(
      `${AUTH_ENABLED_ENV} is true but FIRE_WATCH_SES_REGION is not an EU region ` +
        `(got ${JSON.stringify(region)}); sign-in mail is sent from the EU only.`,
    );
  }

  const mailDomain = group.FIRE_WATCH_AUTH_MAIL_DOMAIN.toLowerCase();
  if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(mailDomain)) {
    throw new ConfigError(
      'FIRE_WATCH_AUTH_MAIL_DOMAIN must be a domain name, e.g. auth.example.org',
    );
  }
  const fromAddress = group.FIRE_WATCH_AUTH_MAIL_FROM;
  const at = fromAddress.lastIndexOf('@');
  if (at <= 0 || /[\s<>",]/.test(fromAddress)) {
    throw new ConfigError('FIRE_WATCH_AUTH_MAIL_FROM must be a bare e-mail address');
  }
  if (fromAddress.slice(at + 1).toLowerCase() !== mailDomain) {
    throw new ConfigError(
      'FIRE_WATCH_AUTH_MAIL_FROM must be an address on FIRE_WATCH_AUTH_MAIL_DOMAIN',
    );
  }

  const landingUrl = readLandingUrl(group.FIRE_WATCH_AUTH_LANDING_URL);
  const allowedOrigins = readAllowedOrigins(group.FIRE_WATCH_AUTH_ALLOWED_ORIGINS);
  if (!allowedOrigins.includes(new URL(landingUrl).origin)) {
    throw new ConfigError(
      'FIRE_WATCH_AUTH_ALLOWED_ORIGINS must include the origin of FIRE_WATCH_AUTH_LANDING_URL: ' +
        'the landing page POSTs the token from there, and a foreign origin is refused.',
    );
  }

  const configurationSet = env['FIRE_WATCH_SES_CONFIGURATION_SET']?.trim();
  return {
    enabled: true,
    fromAddress,
    mailDomain,
    landingUrl,
    allowedOrigins,
    ses: {
      region,
      accessKeyId: ses.FIRE_WATCH_SES_ACCESS_KEY_ID,
      secretAccessKey: ses.FIRE_WATCH_SES_SECRET_ACCESS_KEY,
      fromAddress: ses.FIRE_WATCH_SES_FROM_ADDRESS,
      configurationSetName:
        configurationSet === undefined || configurationSet === '' ? null : configurationSet,
    },
  };
}

/**
 * https only, and no fragment or credentials: the token is appended as the fragment, and a
 * URL that already had one would carry two, while userinfo would put a secret in every mail.
 */
function readLandingUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ConfigError(
      `FIRE_WATCH_AUTH_LANDING_URL must be an absolute URL, got ${JSON.stringify(raw)}`,
    );
  }
  if (url.protocol !== 'https:') {
    throw new ConfigError(`FIRE_WATCH_AUTH_LANDING_URL must be https, got ${JSON.stringify(raw)}`);
  }
  if (raw.includes('#') || url.username !== '' || url.password !== '') {
    throw new ConfigError(
      'FIRE_WATCH_AUTH_LANDING_URL must carry no fragment and no credentials; the token is ' +
        'appended as the fragment',
    );
  }
  return url.href;
}

/** Each entry an exact https origin, as a browser sends it in `Origin` — no path, no slash. */
function readAllowedOrigins(raw: string): readonly string[] {
  const origins = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  if (origins.length === 0) {
    throw new ConfigError('FIRE_WATCH_AUTH_ALLOWED_ORIGINS must name at least one origin');
  }
  for (const origin of origins) {
    const parsed = parseUrlOrNull(origin);
    if (parsed === null || parsed.protocol !== 'https:' || parsed.origin !== origin) {
      throw new ConfigError(
        `FIRE_WATCH_AUTH_ALLOWED_ORIGINS entries must be exact https origins ` +
          `(scheme://host[:port], no path), got ${JSON.stringify(origin)}`,
      );
    }
  }
  return [...new Set(origins)];
}
