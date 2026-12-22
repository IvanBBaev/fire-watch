import { channelResponse } from './channel-response.js';

export type ConfirmationResult =
  'confirmed' | 'invalid' | 'expired' | 'used' | 'replaced' | 'removed' | 'unavailable' | 'failed';

export async function confirmEmail(
  token: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<ConfirmationResult> {
  if (!/^[A-Za-z0-9_-]{43}$/u.test(token)) return 'invalid';
  try {
    const response = await request('/api/v1/channels/email/confirm', {
      method: 'POST',
      credentials: 'omit',
      mode: 'same-origin',
      referrerPolicy: 'strict-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
      signal,
    });
    if (response.status === 404 || response.status === 503) return 'unavailable';
    if (response.status !== 400 && response.status !== 200) return 'failed';
    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null) return 'failed';
    if (response.status === 200)
      return channelResponse(response, data) === 'confirmed' ? 'confirmed' : 'failed';
    if (!('code' in data)) return 'failed';
    switch (data.code) {
      case 'link_invalid':
        return 'invalid';
      case 'link_expired':
        return 'expired';
      case 'link_used':
        return 'used';
      case 'link_superseded':
        return 'replaced';
      case 'channel_removed':
        return 'removed';
      default:
        return 'failed';
    }
  } catch {
    return 'failed';
  }
}
