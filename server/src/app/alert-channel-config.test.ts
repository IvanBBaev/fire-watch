import { describe, expect, it } from 'vitest';

import { readOperatorAlerts } from './alert-channel-config.js';
import { ConfigError } from './config-values.js';

const OPERATOR = {
  FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN: '9:op',
  FIRE_WATCH_OPERATOR_TELEGRAM_CHAT_ID: '-1001234',
};

describe('readOperatorAlerts', () => {
  it('is off when neither variable is set, and whole when both are', () => {
    expect(readOperatorAlerts({})).toBeNull();
    expect(readOperatorAlerts(OPERATOR)).toEqual({ botToken: '9:op', chatId: '-1001234' });
  });

  it.each([
    ['half a channel', { FIRE_WATCH_OPERATOR_TELEGRAM_BOT_TOKEN: '9:op' }],
    ['the user bot', { ...OPERATOR, FIRE_WATCH_TELEGRAM_BOT_TOKEN: '9:op' }],
    ['a chat name', { ...OPERATOR, FIRE_WATCH_OPERATOR_TELEGRAM_CHAT_ID: '@fw_alerts' }],
  ])('refuses %s', (_name, env) => {
    expect(() => readOperatorAlerts(env)).toThrow(ConfigError);
  });
});
